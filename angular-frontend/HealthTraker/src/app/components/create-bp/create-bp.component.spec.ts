import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { CreateBpComponent } from './create-bp.component';

describe('CreateBpComponent', () => {
  let component: CreateBpComponent;
  let fixture: ComponentFixture<CreateBpComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [ CreateBpComponent ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(CreateBpComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
