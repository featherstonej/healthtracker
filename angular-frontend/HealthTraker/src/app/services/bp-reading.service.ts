import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { BloodPressureReading } from '../models/blood-pressure-reading';
import { User } from '../models/user';

// Headers for the requests
const httpOptions = {
  headers: new HttpHeaders({ 'Content-Type': 'application/json',
  // Add our Basic ssl Authorization username and password from the backend SSL setup
  Authorization: 'Basic ' + btoa('admin:rHk#Uov3L^KL0get')})
};

@Injectable({
  providedIn: 'root'
})
export class BpReadingService {
  // Get the endpoint urls from the environment variables
  getReadings: string = environment.getBPByUser;
  getReadingsByYear: string = environment.getBPByUserYear;
  createBP: string = environment.createBP;
  getAvgBP: string = environment.getAvgBP;
  getAvgBPByYear: string = environment.getAvgBPByYear;

  // Constructor with the HttpClient defined.
  constructor(private httpCli: HttpClient) { }

  // Function for getting Blood Pressure Readings for user
  getBPByUser(user: User): Observable<BloodPressureReading[]> {
    return this.httpCli.post<BloodPressureReading[]>(this.getReadings, user, httpOptions);
  }

  //Function for getting Blood Pressure Readings for user by year
  getBPByUserYear(user: User, year: any): Observable<any> {
    let _data = {
      user: user,
      year: year
    }
    return this.httpCli.post<any>(this.getReadingsByYear, _data, httpOptions);
  }

  // Function for saving a Blood Pressure Reading
  saveReading(reading: BloodPressureReading): Observable<BloodPressureReading> {
    return this.httpCli.post<BloodPressureReading>(
      this.createBP, reading, httpOptions);
  }

  // Function for getting the average Blood Pressure Readings
  getAvgBPByUser(user: User): Observable<any> {
    return this.httpCli.post<any>(this.getAvgBP, user, httpOptions);
  }
  // Function for getting the average Blood Preassure readings for a user by year
  getAvgBPByUserByYear(user: User, year: any): Observable<any> {
    let _data = {
      user: user,
      year: year
    }
    return this.httpCli.post<any>(this.getAvgBPByYear, _data, httpOptions);
  }
}
