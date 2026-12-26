import { Routes } from '@angular/router';
import { Homepage } from './pages/homepage/homepage';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: Homepage },
];
