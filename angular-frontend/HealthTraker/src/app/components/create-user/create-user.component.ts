import { Component, OnInit } from '@angular/core';
import { UserService } from '../../services/user.service';
import { User } from '../../models/user';
import { BloodType } from '../../models/blood-type';
import { Router } from '@angular/router';
import { BTypeService } from 'src/app/services/b-type.service';
import * as forge from 'node-forge';

@Component({
  selector: 'app-create-user',
  templateUrl: './create-user.component.html',
  styleUrls: ['./create-user.component.css']
})
export class CreateUserComponent implements OnInit {

  /* 
   * Create an placeholder for the different blood types.
   * This will be used to populate the dropdown for 
   * blood type on the form.
   */

  bloodTypes: BloodType[] = [];
  
  // This holds the blood type chosen from the form.
  bloodType = null;

  // This is the object the form sends values to using databinding
  user: User = {
    userId: -1,
    firstName: '',
    lastName: '',
    dateOfBirth: null,
    email: '',
    userPassword: '',
    bloodTypeHolder: null,
    glucoseReadings: null,
    bloodPressureReadings: null
  };

  // Component contructor with Router, UserService, and BTypeService defined.
  constructor(private uServ: UserService,
              private btServ: BTypeService,
              private router: Router) { }

  // When the form loads, grab the blood types from the database
  ngOnInit(): void {
    this.btServ.getBloodType().subscribe(
      res => {
        this.bloodTypes = res;
        console.log("Response: ", res);   // For debugging only
      },
      error => {
        console.log('Error: ', error);    // Send errors to the console
      }
    )
  }

  createNewUser() {
    /*
     * Get the Bloodtype object based on selected option
     * and assign it to the BloodTypeHolder for the new
     * user.
     */
    this.user.bloodTypeHolder = this.bloodTypes[this.bloodType];
    // Use SHA512 to scramble the password before storing it.
    let md = forge.md.sha512.create();
    /*
     * We add the email address as a sort of salt to the password
     * This prevents same passwords from appearing the same in the 
     * database.
     */
    md.update(this.user.userPassword + this.user.email);
    // Transform the resulting string into Hex and assign to new user
    this.user.userPassword = md.digest().toHex();
    this.uServ.createNewUser(this.user).subscribe(
      res => {
        // Upon success, save the new user in the session.
        sessionStorage.setItem('user', JSON.stringify(res));
        // Route the new user to their profile page.
        this.router.navigate(['/profile']);
      },
      error => {
        console.log('Error: ', error);    // Send errors to the console
      }
    );
  }

}
