import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { CreateSugarComponent } from './create-sugar.component';

describe('CreateSugarComponent', () => {
  let component: CreateSugarComponent;
  let fixture: ComponentFixture<CreateSugarComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [ CreateSugarComponent ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(CreateSugarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
