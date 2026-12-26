import { Component, computed, signal } from '@angular/core';
import { MatAutocompleteModule } from '@angular/material/autocomplete';

@Component({
  imports: [MatAutocompleteModule],
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  readonly message = signal('');
  private readonly cities = ['Vienna', 'Berlin', 'Paris', 'London', 'Peking', 'Amsterdam'];
  private readonly query = signal('');
  readonly suggestions = computed(() => {
    const prefix = this.query().trim().toLowerCase();
    return prefix ? this.cities.filter((name) => name.toLowerCase().startsWith(prefix)) : [];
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
    const city = this.cities.find(
      (name) => name.toLowerCase() === normalizedQuery,
    );

    this.message.set(
      city ? `Selected city: ${city}` : 'City not found. Try Vienna or Berlin.',
    );
  }
}
