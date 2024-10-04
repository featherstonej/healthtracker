import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { AvgSugarChartComponent } from './avg-sugar-chart.component';

describe('AvgSugarChartComponent', () => {
  let component: AvgSugarChartComponent;
  let fixture: ComponentFixture<AvgSugarChartComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [ AvgSugarChartComponent ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(AvgSugarChartComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
