import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { App } from '../../app';
import { appConfig } from '../../app.config';

describe('Homepage', () => {
  it('renders the title and city search at the root URL', async () => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [...appConfig.providers, provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/topics').flush({ topics: ['Vienna'] });
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('h1')?.textContent).toBe('The Weather Archive');
    expect(root.querySelector('app-city-search input')?.matches(':enabled')).toBe(true);
    http.verify();
  });
});
