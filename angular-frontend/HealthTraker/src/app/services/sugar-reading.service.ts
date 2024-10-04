import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { User } from '../models/user';
import { GlucoseReading } from '../models/glucose-reading';

// Headers for the requests
const httpOptions = {
  headers: new HttpHeaders({ 'Content-Type': 'application/json',
  // Add our Basic ssl Authorization username and password from the backend SSL setup
  Authorization: 'Basic ' + btoa('admin:rHk#Uov3L^KL0get')})
};

@Injectable({
  providedIn: 'root'
})
export class SugarReadingService {
  // Get the endpoint urls from the environment variables
  getReadings: string = environment.getSugarByUser;
  createSugar: string = environment.createSugar;
  getAvgSugar: string = environment.getAvgSugar;

  // Constructor with the HttpClient defined.
  constructor(private httpCli: HttpClient) { }

  // Function for getting Sugar Readings by user.
  getSugarByUser(user: User): Observable<GlucoseReading[]> {
    return this.httpCli.post<GlucoseReading[]>(this.getReadings, user, httpOptions);
  }

  // Function for saving Sugar Readings
  saveReading(reading: GlucoseReading): Observable<GlucoseReading> {
    return this.httpCli.post<GlucoseReading>(
      this.createSugar, reading, httpOptions);
  }

  // Function for getting the average Sugar Readings
  getAvgSugarByUser(user: User): Observable<any> {
    return this.httpCli.post<any>(this.getAvgSugar, user, httpOptions);
  }
}
