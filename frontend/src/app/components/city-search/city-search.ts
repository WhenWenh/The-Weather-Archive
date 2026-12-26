import { Component, computed, inject, signal } from '@angular/core';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { WeatherService } from '../../services/weather.service';

@Component({
  imports: [MatAutocompleteModule],
  selector: 'app-city-search',
  templateUrl: './city-search.html',
  styleUrl: './city-search.css',
})
export class CitySearch {
  readonly message = signal('');
  readonly validationError = signal('');
  private selectedCity: string | null = null;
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
  private readonly candidate = computed(() => this.activeCity() ?? this.suggestions()[0]);
  readonly completion = computed(() => {
    const match = this.candidate();
    const prefix = this.query();
    return match && prefix === prefix.trim() && prefix.length < match.length
      ? match
      : '';
  });

  completeCity(event: KeyboardEvent, input: HTMLInputElement): void {
    const name = this.candidate();
    if (event.key !== 'Tab' || !name || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || event.isComposing) {
      return;
    }
    event.preventDefault();
    input.value = name;
    this.selectCity(name);
  }

  selectCity(name: string): void {
    this.selectedCity = name;
    this.validationError.set('');
    this.message.set('');
    this.dismissSuggestions();
  }

  dismissSuggestions(): void {
    this.activeCity.set(null);
    this.query.set('');
  }

  showSuggestions(value: string): void {
    this.selectedCity = null;
    this.validationError.set('');
    this.activeCity.set(null);
    this.query.set(value);
    this.message.set('');
  }

  search(event: Event, query: string): void {
    event.preventDefault();
    if (!this.cities().length) return;

    if (this.selectedCity && query === this.selectedCity && this.cities().includes(query)) {
      this.message.set(`Selected city: ${this.selectedCity}`);
      return;
    }

    const prefix = query.trim().toLowerCase();
    const hasMatches = this.cities().some(city => city.toLowerCase().startsWith(prefix));
    this.validationError.set(
      !prefix ? 'Enter a city and choose a suggestion.'
        : hasMatches ? 'Select a suggestion with a click, Enter or Tab.'
        : 'City not found. Try another city.',
    );
  }
}
