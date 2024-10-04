import { TestBed } from '@angular/core/testing';

import { SugarReadingService } from './sugar-reading.service';

describe('SugarReadingService', () => {
  let service: SugarReadingService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(SugarReadingService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
