import { Component, OnInit } from '@angular/core';
import { GlucoseReading } from 'src/app/models/glucose-reading';
import { Router } from '@angular/router';
import { SugarReadingService } from 'src/app/services/sugar-reading.service';

@Component({
  selector: 'app-create-sugar',
  templateUrl: './create-sugar.component.html',
  styleUrls: ['./create-sugar.component.css']
})
export class CreateSugarComponent implements OnInit {

  // This is the object the form sends values to using databinding
  reading: GlucoseReading = {
    glucoseReadingId: -1,
    readingDate: null,
    glucoseReading: 0,
    beforeMeal: null,
    tooMuchFood: null,
    notEnoughFood: null,
    userHolder: null
  };

  // Component contructor with Router and SugarReadingService defined.
  constructor(private router: Router,
              private gServ: SugarReadingService) { }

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
      Using the SugarReadingService, we send the data to the service
      to be processed for saving. 
    */
    this.gServ.saveReading(this.reading).subscribe(
      res => {
        alert('Reading saved.');          // Send an alert informing user record was saved.
        this.router.navigate(['/sugar']); // Route the user back to /bp page
      },
      error => {
        console.log('Error: ', error);    // Send errors to the console
      }
    );
  }
}
