INSERT INTO picture (
    topic,
    ts,
    original_key,
    temp,
    humidity,
    pressure
)
VALUES (
    'Vienna',
    '2026-12-26T12:00:00Z',
    'originals/Vienna/2026-12-26/12-00-00.jpg',
    4.5,
    72,
    1013.2
)
ON CONFLICT (original_key) DO NOTHING;
