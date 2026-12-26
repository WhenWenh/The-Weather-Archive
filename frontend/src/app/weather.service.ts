import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class WeatherService {
  private readonly http = inject(HttpClient);

  getTopics() {
    return this.http.get<{ topics: string[] }>('/topics').pipe(
      map(({ topics }) => topics)
    );
  }
}
