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
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('The Weather Archive');
  });

  async function setupSearch() {
    const fixture = TestBed.createComponent(App);
    const loader = TestbedHarnessEnvironment.loader(fixture);
    const search = await loader.getHarness(MatAutocompleteHarness);
    return { fixture, search };
  }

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
    const { search } = await setupSearch();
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
