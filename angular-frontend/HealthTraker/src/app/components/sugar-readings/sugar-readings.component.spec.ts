import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { SugarReadingsComponent } from './sugar-readings.component';

describe('SugarReadingsComponent', () => {
  let component: SugarReadingsComponent;
  let fixture: ComponentFixture<SugarReadingsComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [ SugarReadingsComponent ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(SugarReadingsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
