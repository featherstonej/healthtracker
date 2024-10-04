import { Component, OnInit, AfterContentChecked } from '@angular/core';
import { UserService } from 'src/app/services/user.service';
import { User } from '../../models/user';
import { Router } from '@angular/router';
import { BloodType } from 'src/app/models/blood-type';

@Component({
  selector: 'app-user-profile',
  templateUrl: './user-profile.component.html',
  styleUrls: ['./user-profile.component.css']
})
export class UserProfileComponent implements OnInit, AfterContentChecked {

  // Used to tell the loading spinner to display
  doneLoading = true;
  /*
   * The user.bloodTypeHolder needs some information. 
   * This will be over written with the users actual
   * blood type
   */ 
  bloodType: BloodType = {
    bloodTypeId: 1,
    type: 'A POS'
  };
  user: User = {
    userId: -1,
    firstName: '',
    lastName: '',
    email: '',
    userPassword: '',
    dateOfBirth: null,
    bloodTypeHolder: this.bloodType,
    glucoseReadings: null,
    bloodPressureReadings: null
  };

  constructor(private uServ: UserService,
              private router: Router) { }

  ngOnInit(): void {
  }

  logout() {
    // Clear out the session storage on logout
    sessionStorage.clear();
    // Navigate back to the login screen
    this.router.navigate(['/login']);
  }

  ngAfterContentChecked(): void {
    setTimeout(myFunc => {
      // If no successful login occured go back to the login screen
      if (sessionStorage.getItem('user') === null) {
        this.router.navigateByUrl('/login');
      } else {
        // If a user logged in, set the profile page to that user
        this.user = JSON.parse(sessionStorage.getItem('user'));
        // Tell the spinner to not display
        this.doneLoading = false;
      }
    }, 1000
    );
  }
}
