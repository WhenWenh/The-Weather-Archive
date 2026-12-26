import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { vi } from 'vitest';
import { TestKey } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatAutocompleteHarness } from '@angular/material/autocomplete/testing';
import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  function topicsRequest() {
    return TestBed.inject(HttpTestingController).expectOne({ method: 'GET', url: '/topics' });
  }

  it('shows only topics returned by the backend', async () => {
    const { fixture, search } = await setupSearch(['Prague']);
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('The Weather Archive');
    await search.enterText('P');
    const options = await search.getOptions();
    expect(await Promise.all(options.map(option => option.getText()))).toEqual(['Prague']);
  });

  it('keeps search disabled while loading and lets users retry a failed request', () => {
    const fixture = TestBed.createComponent(App);
    const root = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    expect(root.querySelector('input')!.disabled).toBe(true);
    topicsRequest().flush({}, { status: 500, statusText: 'Server error' });
    fixture.detectChanges();
    expect(root.textContent).toContain('Could not load cities');
    root.querySelector('button')!.click();
    topicsRequest().flush({ topics: ['Vienna'] });
    fixture.detectChanges();
    expect(root.querySelector('input')!.disabled).toBe(false);
  });

  it('explains an empty list of topics', async () => {
    const { fixture, search } = await setupSearch([]);
    expect(await search.isDisabled()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('No cities available');
  });

  async function setupSearch(topics = ['Paris', 'Peking', 'Vienna']) {
    const fixture = TestBed.createComponent(App);
    topicsRequest().flush({ topics });
    fixture.detectChanges();
    const loader = TestbedHarnessEnvironment.loader(fixture);
    const search = await loader.getHarness(MatAutocompleteHarness);
    const root = fixture.nativeElement as HTMLElement;
    const submit = () => {
      root.querySelector('button')!.click();
      fixture.detectChanges();
      return root.querySelector('[role="status"]')!.textContent?.trim();
    };
    return { fixture, search, submit };
  }

  it('rejects empty input and unknown cities and clears the error on edit', async () => {
    const { search, submit } = await setupSearch();
    const input = await search.host();
    expect(submit()).toContain('Enter a city');
    await search.enterText('Graz');
    expect(submit()).toContain('City not found');
    expect(await input.getAttribute('aria-invalid')).toBe('true');
    expect(await search.getValue()).toBe('Graz');
    await search.clear();
    expect(await input.getAttribute('aria-invalid')).toBe('false');
  });

  it('requires a selection even for a fully typed city and accepts Tab to confirm it', async () => {
    const { search, submit } = await setupSearch();
    await search.enterText('vienna');
    expect(submit()).toContain('Select a suggestion');
    await search.focus();
    await (await search.host()).sendKeys(TestKey.TAB);
    expect(submit()).toBe('Selected city: Vienna');
  });

  it('invalidates an earlier selection when the user types another valid city', async () => {
    const { search, submit } = await setupSearch();
    await search.enterText('P');
    await search.selectOption({ text: 'Paris' });
    await search.clear();
    await search.enterText('Vienna');
    expect(submit()).toContain('Select a suggestion');
  });

  it('filters cities by prefix and hides empty results', async () => {
    const { search } = await setupSearch();
    expect(await search.isOpen()).toBe(false);
    await search.enterText(' p');
    const options = await search.getOptions();
    expect(await Promise.all(options.map(option => option.getText()))).toEqual(['Paris', 'Peking']);
    await search.enterText('E');
    expect(await search.getOptions()).toHaveLength(1);
    await search.enterText('x');
    expect(await search.getValue()).toBe(' pEx');
    await vi.waitFor(async () => expect(await search.isOpen()).toBe(false));
    await search.clear();
    expect(await search.isOpen()).toBe(false);
  });

  it('fills the input on click and keeps the selected city searchable', async () => {
    const { fixture, search } = await setupSearch();
    await search.enterText('vi');
    await search.selectOption({ text: 'Vienna' });
    expect(await search.getValue()).toBe('Vienna');
    expect(await search.isOpen()).toBe(false);
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector('button')!.click();
    fixture.detectChanges();
    expect(root.querySelector('[role="status"]')?.textContent).toContain('Selected city: Vienna');
  });

  it('previews the remaining letters and completes a unique city on Tab', async () => {
    const { fixture, search } = await setupSearch();
    const root = fixture.nativeElement as HTMLElement;
    await search.enterText('Vie');
    expect(await search.getValue()).toBe('Vie');
    expect(root.querySelector('.completion')?.lastChild?.textContent).toBe('nna');
    const input = await search.host();
    await input.sendKeys(TestKey.TAB);
    expect(await search.getValue()).toBe('Vienna');
    expect(root.querySelector('.completion')).toBeNull();
    expect(await search.isOpen()).toBe(false);
  });

  it('completes the first match on Tab even when several cities match', async () => {
    const { search } = await setupSearch();
    await search.enterText('P');
    const input = await search.host();
    await input.sendKeys(TestKey.TAB);
    expect(await search.getValue()).toBe('Paris');
  });

  it('updates the inline preview with the highlighted option and accepts it on Tab', async () => {
    const { fixture, search } = await setupSearch();
    const root = fixture.nativeElement as HTMLElement;
    const suffix = () => root.querySelector('.completion')?.lastChild?.textContent;
    const input = await search.host();
    await search.enterText('P');
    await input.sendKeys(TestKey.DOWN_ARROW);
    expect(suffix()).toBe('aris');
    await input.sendKeys(TestKey.DOWN_ARROW);
    expect(suffix()).toBe('eking');
    await input.sendKeys(TestKey.UP_ARROW);
    expect(suffix()).toBe('aris');
    await input.sendKeys(TestKey.DOWN_ARROW);
    expect(await search.getValue()).toBe('P');
    await input.sendKeys(TestKey.TAB);
    expect(await search.getValue()).toBe('Peking');
    expect(await search.isOpen()).toBe(false);
  });

  it('supports keyboard navigation, dismissal and selection', async () => {
    const { search, submit } = await setupSearch();
    const input = await search.host();
    await search.enterText('p');
    await input.sendKeys(TestKey.DOWN_ARROW, TestKey.ESCAPE);
    expect(await search.isOpen()).toBe(false);
    expect(await search.getValue()).toBe('p');
    await search.enterText('e');
    await input.sendKeys(TestKey.DOWN_ARROW, TestKey.ENTER);
    expect(await search.getValue()).toBe('Peking');
    expect(await search.isOpen()).toBe(false);
  });
});
