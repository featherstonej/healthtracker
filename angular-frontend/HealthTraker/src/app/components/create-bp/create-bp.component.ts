import { Component, OnInit } from '@angular/core';
import {MatDatepickerModule} from '@angular/material/datepicker';
import { Router } from '@angular/router';
import { BloodPressureReading } from 'src/app/models/blood-pressure-reading';
import { BpReadingService } from 'src/app/services/bp-reading.service';

@Component({
  selector: 'app-create-bp',
  templateUrl: './create-bp.component.html',
  styleUrls: ['./create-bp.component.css']
})
export class CreateBpComponent implements OnInit {

  // This is the object the form sends values to using databinding
  reading: BloodPressureReading = {
    bloodPressureReadingId: -1,
    readingDate: null,
    systolic: 0,
    diastolic: 0,
    heartRate: 0,
    userHolder: null
  };
  
  // Component contructor with Router and BpReadingService defined.
  constructor(private router: Router,
              private bServ: BpReadingService) { }

  ngOnInit(): void {
    // Check to make sure a user is logged in
    if(sessionStorage.getItem('user') === null) {
      this.router.navigate(['/']);
    }
  }

  saveReading() {
    // Assign the session user to this reading before submitting
    this.reading.userHolder = JSON.parse(sessionStorage.getItem('user'));
    /*     
      Using the BpReadingService, we send the data to the service
      to be processed for saving. 
    */
    this.bServ.saveReading(this.reading).subscribe(
      res => {
        alert('Reading saved');         // Send an alert informing user record was saved.
        this.router.navigate(['/bp']);  // Route the user back to /bp page
      },
      error => {
        console.log('Error: ', error);  // Send errors to the console
      }
    );
  }
}
