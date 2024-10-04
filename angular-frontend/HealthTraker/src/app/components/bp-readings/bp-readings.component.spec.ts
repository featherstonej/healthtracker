import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { BpReadingsComponent } from './bp-readings.component';

describe('BpReadingsComponent', () => {
  let component: BpReadingsComponent;
  let fixture: ComponentFixture<BpReadingsComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [ BpReadingsComponent ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(BpReadingsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
