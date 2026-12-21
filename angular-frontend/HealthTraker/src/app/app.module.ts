import { BrowserModule } from '@angular/platform-browser';
import { NgModule } from '@angular/core';
import { HttpClientModule } from '@angular/common/http';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { UserProfileComponent } from './components/user-profile/user-profile.component';
import { LoginComponent } from './components/login/login.component';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { MatCardModule } from '@angular/material/card';
// import { MatExpansionModule } from '@angular/material/expansion';
import { MatButtonModule } from '@angular/material/button';
// import { MatTabsModule } from '@angular/material/tabs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { MatSortModule } from '@angular/material/sort';
import { MatSelectModule } from '@angular/material/select';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { BpReadingsComponent } from './components/bp-readings/bp-readings.component';
import { SugarReadingsComponent } from './components/sugar-readings/sugar-readings.component';
import { CreateBpComponent } from './components/create-bp/create-bp.component';
import { ChartsModule } from 'ng2-charts';
import { CreateUserComponent } from './components/create-user/create-user.component';
import { CreateSugarComponent } from './components/create-sugar/create-sugar.component';
import { BooleanConvertPipe } from './pipes/boolean-convert.pipe';
import { AvgSugarChartComponent } from './components/avg-sugar-chart/avg-sugar-chart.component';

@NgModule({
  declarations: [
    AppComponent,
    UserProfileComponent,
    LoginComponent,
    BpReadingsComponent,
    SugarReadingsComponent,
    CreateBpComponent,
    CreateUserComponent,
    CreateSugarComponent,
    BooleanConvertPipe,
    AvgSugarChartComponent
  ],
  imports: [
    BrowserModule,
    AppRoutingModule,
    HttpClientModule,
    FormsModule,
    ReactiveFormsModule,
    BrowserAnimationsModule,
    MatCardModule,
    // MatExpansionModule,
    MatButtonModule,
    // MatTabsModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSortModule,
    MatInputModule,
    MatSelectModule,
    MatTableModule,
    MatPaginatorModule,
    MatDatepickerModule,
    MatNativeDateModule,
    BaseChartDirective,
  ],
  providers: [],
  bootstrap: [AppComponent]
})
export class AppModule { }
