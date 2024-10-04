import { TestBed } from '@angular/core/testing';

import { BpReadingService } from './bp-reading.service';

describe('BpReadingService', () => {
  let service: BpReadingService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(BpReadingService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
