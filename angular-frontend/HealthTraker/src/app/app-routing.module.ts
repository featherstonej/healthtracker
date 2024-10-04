import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { UserProfileComponent } from './components/user-profile/user-profile.component';
import { LoginComponent } from './components/login/login.component';
import { BpReadingsComponent } from './components/bp-readings/bp-readings.component';
import { SugarReadingsComponent } from './components/sugar-readings/sugar-readings.component';
import { CreateBpComponent } from './components/create-bp/create-bp.component';
import { CreateUserComponent } from './components/create-user/create-user.component';
import { CreateSugarComponent } from './components/create-sugar/create-sugar.component';

// Setup all the routes to the different components
const routes: Routes = [
  {path: 'login', component: LoginComponent},
  {path: 'profile', component: UserProfileComponent },
  {path: 'bp', component: BpReadingsComponent},
  {path: 'sugar', component: SugarReadingsComponent},
  {path: 'newBP', component: CreateBpComponent},
  {path: 'newSugar', component: CreateSugarComponent},
  {path: 'register', component: CreateUserComponent},
  {path: '', redirectTo: '/login', pathMatch: 'full'}
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
