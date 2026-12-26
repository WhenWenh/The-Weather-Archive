import { Component, computed, inject, signal } from '@angular/core';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { WeatherService } from './weather.service';

@Component({
  imports: [MatAutocompleteModule],
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  readonly message = signal('');
  private readonly weather = inject(WeatherService);
  readonly cities = signal<string[]>([]);
  readonly loading = signal(false);
  readonly loadFailed = signal(false);

  constructor() {
    this.loadTopics();
  }

  loadTopics(): void {
    this.loading.set(true);
    this.loadFailed.set(false);
    this.message.set('Loading cities…');
    this.weather.getTopics().subscribe({
      next: (topics) => {
        this.cities.set(topics);
        this.loading.set(false);
        this.message.set(topics.length ? '' : 'No cities available yet.');
      },
      error: () => {
        this.loading.set(false);
        this.loadFailed.set(true);
        this.message.set('Could not load cities. Please try again.');
      },
    });
  }

  private readonly query = signal('');
  readonly suggestions = computed(() => {
    const prefix = this.query().trim().toLowerCase();
    return prefix ? this.cities().filter((name) => name.toLowerCase().startsWith(prefix)) : [];
  });

  readonly activeCity = signal<string | null>(null);
  readonly completion = computed(() => {
    const match = this.activeCity() ?? this.suggestions()[0];
    const prefix = this.query();
    return match && prefix === prefix.trim() && prefix.length < match.length
      ? match
      : '';
  });

  completeCity(event: KeyboardEvent, input: HTMLInputElement): void {
    const name = this.completion();
    if (event.key !== 'Tab' || !name || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || event.isComposing) {
      return;
    }
    event.preventDefault();
    input.value = name;
    this.dismissSuggestions();
  }

  dismissSuggestions(): void {
    this.activeCity.set(null);
    this.query.set('');
  }

  showSuggestions(value: string): void {
    this.activeCity.set(null);
    this.query.set(value);
    this.message.set('');
  }

  search(event: Event, query: string): void {
    event.preventDefault();
    this.dismissSuggestions();

    const normalizedQuery = query.trim().toLowerCase();
    const city = this.cities().find(
      (name) => name.toLowerCase() === normalizedQuery,
    );

    this.message.set(
      city ? `Selected city: ${city}` : 'City not found. Choose a city from the suggestions.',
    );
  }
}
