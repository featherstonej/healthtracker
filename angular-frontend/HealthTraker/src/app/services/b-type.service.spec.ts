import { TestBed } from '@angular/core/testing';

import { BTypeService } from './b-type.service';

describe('BTypeService', () => {
  let service: BTypeService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(BTypeService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
