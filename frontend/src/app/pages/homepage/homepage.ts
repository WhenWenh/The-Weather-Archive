import { Component } from '@angular/core';
import { CitySearch } from '../../components/city-search/city-search';

@Component({
  selector: 'app-homepage',
  imports: [CitySearch],
  templateUrl: './homepage.html',
  styleUrl: './homepage.css',
})
export class Homepage {}
