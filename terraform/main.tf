# The Weather Archive — AWS infrastructure draft.
#
# Provisions the building blocks from doc/arc42.md:
#   FrontendWebApplication (Amplify, managed separately) -> APIService (Lambda + API Gateway)
#   -> S3 (media) / RDS Postgres (metadata) / Redis Cloud (cache, external, see variables).
#   PictureService (Lambda) and VideoService (Lambda, EventBridge schedule).
#
# Redis Cloud is not managed here (constraint C-02, no Terraform provider configured);
# its connection details are injected into the Lambdas through variables.
#
# The Lambda packages below are inline placeholders so that plan/apply works before the
# backend exists. Replace the archive_file sources with the real build artifacts later.

variable "project_name" {
  type    = string
  default = "weather-archive"
}

variable "environment" {
  type    = string
  default = "dev"
}

variable "tags" {
  type    = map(string)
  default = {}
}

variable "force_destroy" {
  description = "Allow destroying the S3 bucket with all objects (dev convenience)."
  type        = bool
  default     = false
}

variable "db_name" {
  type    = string
  default = "weatherarchive"
}

variable "db_username" {
  type    = string
  default = "weather"
}

variable "db_instance_class" {
  type    = string
  default = "db.t4g.micro"
}

variable "db_engine_version" {
  type    = string
  default = "16"
}

variable "db_allocated_storage" {
  type    = number
  default = 20
}

variable "lambda_runtime" {
  type    = string
  default = "nodejs20.x"
}

variable "log_retention_days" {
  type    = number
  default = 14
}

variable "video_schedule_expression" {
  description = "EventBridge schedule for VideoService (period still open, see arc42 9.2)."
  type        = string
  default     = "rate(1 hour)"
}

variable "redis_host" {
  type    = string
  default = ""
}

variable "redis_port" {
  type    = number
  default = 6379
}

variable "redis_password" {
  type      = string
  sensitive = true
  default   = ""
}

variable "vpc_cidr" {
  type    = string
  default = "10.0.0.0/16"
}

variable "public_subnet_cidrs" {
  type    = list(string)
  default = ["10.0.0.0/24", "10.0.1.0/24"]
}

variable "private_subnet_cidrs" {
  type    = list(string)
  default = ["10.0.10.0/24", "10.0.11.0/24"]
}

locals {
  name = "${var.project_name}-${var.environment}"

  tags = merge(
    {
      Project     = var.project_name
      Environment = var.environment
      ManagedBy   = "terraform"
    },
    var.tags
  )

  get_routes = toset(["topics", "availability", "data"])
}

data "aws_region" "current" {}

data "aws_availability_zones" "available" {
  state = "available"
}

# ---------------------------------------------------------------------------
# Object storage (S3): originals, compressed images and generated videos.
# ---------------------------------------------------------------------------

resource "aws_s3_bucket" "media" {
  bucket_prefix = "${local.name}-media-"
  force_destroy = var.force_destroy

  tags = local.tags
}

resource "aws_s3_bucket_versioning" "media" {
  bucket = aws_s3_bucket.media.id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "media" {
  bucket = aws_s3_bucket.media.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_public_access_block" "media" {
  bucket = aws_s3_bucket.media.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# ---------------------------------------------------------------------------
# Networking: dedicated VPC with public subnets (NAT) and private subnets
# (RDS + Lambdas). Lambdas reach S3, Secrets Manager and Redis Cloud through
# the NAT gateway; S3 traffic also uses a free gateway endpoint. RDS stays
# private inside the VPC.
# ---------------------------------------------------------------------------

resource "aws_vpc" "main" {
  cidr_block           = var.vpc_cidr
  enable_dns_support   = true
  enable_dns_hostnames = true

  tags = merge(local.tags, { Name = "${local.name}-vpc" })
}

resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id

  tags = merge(local.tags, { Name = "${local.name}-igw" })
}

resource "aws_subnet" "public" {
  count = length(var.public_subnet_cidrs)

  vpc_id                  = aws_vpc.main.id
  cidr_block              = var.public_subnet_cidrs[count.index]
  availability_zone       = element(data.aws_availability_zones.available.names, count.index)
  map_public_ip_on_launch = true

  tags = merge(local.tags, { Name = "${local.name}-public-${count.index}" })
}

resource "aws_subnet" "private" {
  count = length(var.private_subnet_cidrs)

  vpc_id            = aws_vpc.main.id
  cidr_block        = var.private_subnet_cidrs[count.index]
  availability_zone = element(data.aws_availability_zones.available.names, count.index)

  tags = merge(local.tags, { Name = "${local.name}-private-${count.index}" })
}

resource "aws_eip" "nat" {
  domain = "vpc"

  tags = merge(local.tags, { Name = "${local.name}-nat" })
}

resource "aws_nat_gateway" "main" {
  allocation_id = aws_eip.nat.id
  subnet_id     = aws_subnet.public[0].id

  tags = merge(local.tags, { Name = "${local.name}-nat" })

  depends_on = [aws_internet_gateway.main]
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id

  tags = merge(local.tags, { Name = "${local.name}-public" })
}

resource "aws_route" "public_internet" {
  route_table_id         = aws_route_table.public.id
  destination_cidr_block = "0.0.0.0/0"
  gateway_id             = aws_internet_gateway.main.id
}

resource "aws_route_table_association" "public" {
  count = length(aws_subnet.public)

  subnet_id      = aws_subnet.public[count.index].id
  route_table_id = aws_route_table.public.id
}

resource "aws_route_table" "private" {
  vpc_id = aws_vpc.main.id

  tags = merge(local.tags, { Name = "${local.name}-private" })
}

resource "aws_route" "private_nat" {
  route_table_id         = aws_route_table.private.id
  destination_cidr_block = "0.0.0.0/0"
  nat_gateway_id         = aws_nat_gateway.main.id
}

resource "aws_route_table_association" "private" {
  count = length(aws_subnet.private)

  subnet_id      = aws_subnet.private[count.index].id
  route_table_id = aws_route_table.private.id
}

resource "aws_vpc_endpoint" "s3" {
  vpc_id            = aws_vpc.main.id
  service_name      = "com.amazonaws.${data.aws_region.current.name}.s3"
  vpc_endpoint_type = "Gateway"
  route_table_ids   = [aws_route_table.private.id]

  tags = merge(local.tags, { Name = "${local.name}-s3" })
}

# ---------------------------------------------------------------------------
# Metadata storage (RDS Postgres) in the private subnets.
# ---------------------------------------------------------------------------

resource "aws_security_group" "lambda" {
  name_prefix = "${local.name}-lambda-"
  description = "Egress for Weather Archive Lambda functions"
  vpc_id      = aws_vpc.main.id

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = local.tags

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_security_group" "db" {
  name_prefix = "${local.name}-db-"
  description = "Postgres access from Weather Archive Lambdas"
  vpc_id      = aws_vpc.main.id

  ingress {
    description     = "Postgres from Lambda security group"
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [aws_security_group.lambda.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = local.tags

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_db_subnet_group" "main" {
  name       = "${local.name}-db"
  subnet_ids = aws_subnet.private[*].id

  tags = local.tags
}

resource "aws_db_instance" "main" {
  identifier             = "${local.name}-db"
  engine                 = "postgres"
  engine_version         = var.db_engine_version
  instance_class         = var.db_instance_class
  allocated_storage      = var.db_allocated_storage
  storage_type           = "gp3"
  storage_encrypted      = true
  db_name                = var.db_name
  username               = var.db_username
  port                   = 5432
  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [aws_security_group.db.id]

  # Credentials are generated and kept in AWS Secrets Manager; no password in HCL.
  manage_master_user_password = true

  publicly_accessible     = false
  multi_az                = false
  backup_retention_period = 7
  skip_final_snapshot     = true
  deletion_protection     = false
  apply_immediately       = true

  tags = local.tags
}

# ---------------------------------------------------------------------------
# IAM: one least-privilege role per Lambda (basic logs + VPC access + inline).
# ---------------------------------------------------------------------------

data "aws_iam_policy_document" "lambda_assume" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "api" {
  name               = "${local.name}-api"
  assume_role_policy = data.aws_iam_policy_document.lambda_assume.json

  tags = local.tags
}

resource "aws_iam_role" "picture" {
  name               = "${local.name}-picture"
  assume_role_policy = data.aws_iam_policy_document.lambda_assume.json

  tags = local.tags
}

resource "aws_iam_role" "video" {
  name               = "${local.name}-video"
  assume_role_policy = data.aws_iam_policy_document.lambda_assume.json

  tags = local.tags
}

locals {
  lambda_managed_policies = [
    "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole",
    "arn:aws:iam::aws:policy/service-role/AWSLambdaVPCAccessExecutionRole",
  ]
}

resource "aws_iam_role_policy_attachment" "api" {
  for_each   = toset(local.lambda_managed_policies)
  role       = aws_iam_role.api.name
  policy_arn = each.value
}

resource "aws_iam_role_policy_attachment" "picture" {
  for_each   = toset(local.lambda_managed_policies)
  role       = aws_iam_role.picture.name
  policy_arn = each.value
}

resource "aws_iam_role_policy_attachment" "video" {
  for_each   = toset(local.lambda_managed_policies)
  role       = aws_iam_role.video.name
  policy_arn = each.value
}

data "aws_iam_policy_document" "api" {
  statement {
    sid = "MediaBucketAccess"
    actions = [
      "s3:PutObject",
      "s3:GetObject",
      "s3:DeleteObject",
      "s3:ListBucket",
    ]
    resources = [
      aws_s3_bucket.media.arn,
      "${aws_s3_bucket.media.arn}/*",
    ]
  }

  statement {
    sid       = "DbSecretRead"
    actions   = ["secretsmanager:GetSecretValue"]
    resources = [aws_db_instance.main.master_user_secret[0].secret_arn]
  }
}

resource "aws_iam_role_policy" "api" {
  name   = "${local.name}-api"
  role   = aws_iam_role.api.id
  policy = data.aws_iam_policy_document.api.json
}

data "aws_iam_policy_document" "picture" {
  statement {
    sid = "MediaBucketAccess"
    actions = [
      "s3:PutObject",
      "s3:GetObject",
      "s3:ListBucket",
    ]
    resources = [
      aws_s3_bucket.media.arn,
      "${aws_s3_bucket.media.arn}/*",
    ]
  }
}

resource "aws_iam_role_policy" "picture" {
  name   = "${local.name}-picture"
  role   = aws_iam_role.picture.id
  policy = data.aws_iam_policy_document.picture.json
}

data "aws_iam_policy_document" "video" {
  statement {
    sid = "MediaBucketAccess"
    actions = [
      "s3:PutObject",
      "s3:GetObject",
      "s3:ListBucket",
    ]
    resources = [
      aws_s3_bucket.media.arn,
      "${aws_s3_bucket.media.arn}/*",
    ]
  }
}

resource "aws_iam_role_policy" "video" {
  name   = "${local.name}-video"
  role   = aws_iam_role.video.id
  policy = data.aws_iam_policy_document.video.json
}

# ---------------------------------------------------------------------------
# Lambda placeholder packages (replace with real build artifacts later).
# ---------------------------------------------------------------------------

data "archive_file" "api" {
  type        = "zip"
  output_path = "${path.module}/.lambda/api.zip"

  source {
    filename = "index.mjs"
    content  = <<-EOT
      export const handler = async (event) => ({
        statusCode: 200,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ service: "api", ok: true }),
      });
    EOT
  }
}

data "archive_file" "picture" {
  type        = "zip"
  output_path = "${path.module}/.lambda/picture.zip"

  source {
    filename = "index.mjs"
    content  = <<-EOT
      export const handler = async (event) => ({
        statusCode: 200,
        body: JSON.stringify({ service: "picture", ok: true }),
      });
    EOT
  }
}

data "archive_file" "video" {
  type        = "zip"
  output_path = "${path.module}/.lambda/video.zip"

  source {
    filename = "index.mjs"
    content  = <<-EOT
      export const handler = async (event) => ({
        statusCode: 200,
        body: JSON.stringify({ service: "video", ok: true }),
      });
    EOT
  }
}

# ---------------------------------------------------------------------------
# Lambda functions.
# ---------------------------------------------------------------------------

resource "aws_cloudwatch_log_group" "api" {
  name              = "/aws/lambda/${local.name}-api"
  retention_in_days = var.log_retention_days

  tags = local.tags
}

resource "aws_cloudwatch_log_group" "picture" {
  name              = "/aws/lambda/${local.name}-picture"
  retention_in_days = var.log_retention_days

  tags = local.tags
}

resource "aws_cloudwatch_log_group" "video" {
  name              = "/aws/lambda/${local.name}-video"
  retention_in_days = var.log_retention_days

  tags = local.tags
}

resource "aws_lambda_function" "api" {
  function_name    = "${local.name}-api"
  role             = aws_iam_role.api.arn
  runtime          = var.lambda_runtime
  handler          = "index.handler"
  filename         = data.archive_file.api.output_path
  source_code_hash = data.archive_file.api.output_base64sha256
  timeout          = 30
  memory_size      = 512

  vpc_config {
    subnet_ids         = aws_subnet.private[*].id
    security_group_ids = [aws_security_group.lambda.id]
  }

  environment {
    variables = {
      MEDIA_BUCKET   = aws_s3_bucket.media.bucket
      DB_HOST        = aws_db_instance.main.address
      DB_PORT        = tostring(aws_db_instance.main.port)
      DB_NAME        = var.db_name
      DB_USER        = var.db_username
      DB_SECRET_ARN  = aws_db_instance.main.master_user_secret[0].secret_arn
      REDIS_HOST     = var.redis_host
      REDIS_PORT     = tostring(var.redis_port)
      REDIS_PASSWORD = var.redis_password
    }
  }

  depends_on = [
    aws_iam_role_policy_attachment.api,
    aws_iam_role_policy.api,
    aws_cloudwatch_log_group.api,
  ]

  tags = local.tags
}

resource "aws_lambda_function" "picture" {
  function_name    = "${local.name}-picture"
  role             = aws_iam_role.picture.arn
  runtime          = var.lambda_runtime
  handler          = "index.handler"
  filename         = data.archive_file.picture.output_path
  source_code_hash = data.archive_file.picture.output_base64sha256
  timeout          = 60
  memory_size      = 1024

  # No event source wired yet: the "new DB entry" trigger (Story 22) is still
  # an open point (arc42 9.2). Attach the trigger once the mechanism is chosen.

  vpc_config {
    subnet_ids         = aws_subnet.private[*].id
    security_group_ids = [aws_security_group.lambda.id]
  }

  environment {
    variables = {
      MEDIA_BUCKET = aws_s3_bucket.media.bucket
    }
  }

  depends_on = [
    aws_iam_role_policy_attachment.picture,
    aws_iam_role_policy.picture,
    aws_cloudwatch_log_group.picture,
  ]

  tags = local.tags
}

resource "aws_lambda_function" "video" {
  function_name    = "${local.name}-video"
  role             = aws_iam_role.video.arn
  runtime          = var.lambda_runtime
  handler          = "index.handler"
  filename         = data.archive_file.video.output_path
  source_code_hash = data.archive_file.video.output_base64sha256
  timeout          = 900
  memory_size      = 2048

  vpc_config {
    subnet_ids         = aws_subnet.private[*].id
    security_group_ids = [aws_security_group.lambda.id]
  }

  environment {
    variables = {
      MEDIA_BUCKET  = aws_s3_bucket.media.bucket
      DB_HOST       = aws_db_instance.main.address
      DB_PORT       = tostring(aws_db_instance.main.port)
      DB_NAME       = var.db_name
      DB_USER       = var.db_username
      DB_SECRET_ARN = aws_db_instance.main.master_user_secret[0].secret_arn
    }
  }

  depends_on = [
    aws_iam_role_policy_attachment.video,
    aws_iam_role_policy.video,
    aws_cloudwatch_log_group.video,
  ]

  tags = local.tags
}

# ---------------------------------------------------------------------------
# API Gateway (REST): webcam ingestion (API key) + public read endpoints.
# ---------------------------------------------------------------------------

resource "aws_api_gateway_rest_api" "main" {
  name        = "${local.name}-api"
  description = "Weather Archive REST API"

  endpoint_configuration {
    types = ["REGIONAL"]
  }

  tags = local.tags
}

resource "aws_api_gateway_resource" "images" {
  rest_api_id = aws_api_gateway_rest_api.main.id
  parent_id   = aws_api_gateway_rest_api.main.root_resource_id
  path_part   = "images"
}

resource "aws_api_gateway_method" "images_post" {
  rest_api_id      = aws_api_gateway_rest_api.main.id
  resource_id      = aws_api_gateway_resource.images.id
  http_method      = "POST"
  authorization    = "NONE"
  api_key_required = true
}

resource "aws_api_gateway_integration" "images_post" {
  rest_api_id             = aws_api_gateway_rest_api.main.id
  resource_id             = aws_api_gateway_resource.images.id
  http_method             = aws_api_gateway_method.images_post.http_method
  integration_http_method = "POST"
  type                    = "AWS_PROXY"
  uri                     = aws_lambda_function.api.invoke_arn
}

resource "aws_api_gateway_resource" "get" {
  for_each = local.get_routes

  rest_api_id = aws_api_gateway_rest_api.main.id
  parent_id   = aws_api_gateway_rest_api.main.root_resource_id
  path_part   = each.value
}

resource "aws_api_gateway_method" "get" {
  for_each = local.get_routes

  rest_api_id      = aws_api_gateway_rest_api.main.id
  resource_id      = aws_api_gateway_resource.get[each.key].id
  http_method      = "GET"
  authorization    = "NONE"
  api_key_required = false
}

resource "aws_api_gateway_integration" "get" {
  for_each = local.get_routes

  rest_api_id             = aws_api_gateway_rest_api.main.id
  resource_id             = aws_api_gateway_resource.get[each.key].id
  http_method             = aws_api_gateway_method.get[each.key].http_method
  integration_http_method = "POST"
  type                    = "AWS_PROXY"
  uri                     = aws_lambda_function.api.invoke_arn
}

resource "aws_lambda_permission" "api_gateway" {
  statement_id  = "AllowAPIGatewayInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.api.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_api_gateway_rest_api.main.execution_arn}/*/*"
}

resource "aws_api_gateway_deployment" "main" {
  rest_api_id = aws_api_gateway_rest_api.main.id

  triggers = {
    redeployment = sha1(jsonencode([
      aws_api_gateway_resource.images.id,
      aws_api_gateway_method.images_post.id,
      aws_api_gateway_integration.images_post.id,
      [for key, resource in aws_api_gateway_resource.get : resource.id],
      [for key, method in aws_api_gateway_method.get : method.id],
      [for key, integration in aws_api_gateway_integration.get : integration.id],
    ]))
  }

  lifecycle {
    create_before_destroy = true
  }

  depends_on = [
    aws_api_gateway_integration.images_post,
    aws_api_gateway_integration.get,
  ]
}

resource "aws_api_gateway_stage" "main" {
  deployment_id = aws_api_gateway_deployment.main.id
  rest_api_id   = aws_api_gateway_rest_api.main.id
  stage_name    = var.environment

  tags = local.tags
}

resource "aws_api_gateway_api_key" "webcam" {
  name    = "${local.name}-webcam"
  enabled = true

  tags = local.tags
}

resource "aws_api_gateway_usage_plan" "webcam" {
  name = "${local.name}-webcam"

  api_stages {
    api_id = aws_api_gateway_rest_api.main.id
    stage  = aws_api_gateway_stage.main.stage_name
  }

  throttle_settings {
    burst_limit = 100
    rate_limit  = 50
  }

  tags = local.tags
}

resource "aws_api_gateway_usage_plan_key" "webcam" {
  key_id        = aws_api_gateway_api_key.webcam.id
  key_type      = "API_KEY"
  usage_plan_id = aws_api_gateway_usage_plan.webcam.id
}

# ---------------------------------------------------------------------------
# Scheduler: EventBridge -> VideoService.
# ---------------------------------------------------------------------------

resource "aws_cloudwatch_event_rule" "video_schedule" {
  name                = "${local.name}-video-schedule"
  description         = "Triggers VideoService for the configured time period."
  schedule_expression = var.video_schedule_expression

  tags = local.tags
}

resource "aws_cloudwatch_event_target" "video" {
  rule = aws_cloudwatch_event_rule.video_schedule.name
  arn  = aws_lambda_function.video.arn
}

resource "aws_lambda_permission" "video_events" {
  statement_id  = "AllowEventBridgeInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.video.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.video_schedule.arn
}

# ---------------------------------------------------------------------------
# Outputs.
# ---------------------------------------------------------------------------

output "media_bucket" {
  value = aws_s3_bucket.media.bucket
}

output "vpc_id" {
  value = aws_vpc.main.id
}

output "private_subnet_ids" {
  value = aws_subnet.private[*].id
}

output "nat_gateway_id" {
  value = aws_nat_gateway.main.id
}

output "db_endpoint" {
  value = aws_db_instance.main.endpoint
}

output "db_master_secret_arn" {
  value = aws_db_instance.main.master_user_secret[0].secret_arn
}

output "api_invoke_url" {
  value = aws_api_gateway_stage.main.invoke_url
}

output "api_key_id" {
  value = aws_api_gateway_api_key.webcam.id
}

output "lambda_functions" {
  value = {
    api     = aws_lambda_function.api.function_name
    picture = aws_lambda_function.picture.function_name
    video   = aws_lambda_function.video.function_name
  }
}
