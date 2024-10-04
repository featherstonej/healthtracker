import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { BloodType } from '../models/blood-type';

// Headers for the requests
const httpOptions = {
  headers: new HttpHeaders({ 'Content-Type': 'application/json',
  // Add our Basic ssl Authorization username and password from the backend SSL setup
  'Authorization': 'Basic ' + btoa('admin:rHk#Uov3L^KL0get')})    
};

@Injectable({
  providedIn: 'root'
})
export class BTypeService {
// Get the endpoiont url from the environment variables
getBloodTypes: string = environment.getBloodType;

  // Constructor with the HttpClient defined.
  constructor(private httpCli: HttpClient) { }

  // Function for getting bloodtypes
  getBloodType(): Observable<BloodType[]> {
    /*
     * Use the HttpClient to send a get
     * request for the Bloodtypes to 
     * display in the drop down.
     */
    return this.httpCli.get<BloodType[]>(this.getBloodTypes, httpOptions);
  }
}
