// This file can be replaced during build by using the `fileReplacements` array.
// `ng build --prod` replaces `environment.ts` with `environment.prod.ts`.
// The list of file replacements can be found in `angular.json`.

const baseUri =`https://localhost`;
const port = `9002`;

export const environment = {
  production: false,
  getUsers: `${baseUri}:${port}/api/getUsers`,
  getUserByEmail: `${baseUri}:${port}/api/getUserByEmail`,
  getBPByUser: `${baseUri}:${port}/api/getBPByUser`,
  getBPByUserYear: `${baseUri}:${port}/api/getBPByUserYear`,
  getAvgBP: `${baseUri}:${port}/api/getAvgBP`,
  getAvgBPByYear: `${baseUri}:${port}/api/getAvgBPByYear`,
  getSugarByUser: `${baseUri}:${port}/api/getGlucoseByUser`,
  getAvgSugar: `${baseUri}:${port}/api/getAvgSugar`,
  getBloodType: `${baseUri}:${port}/api/getBloodType`,
  createBP: `${baseUri}:${port}/api/createBP`,
  createSugar: `${baseUri}:${port}/api/createGlucose`,
  createUser: `${baseUri}:${port}/api/createUser`,
};

/*
 * For easier debugging in development mode, you can import the following file
 * to ignore zone related error stack frames such as `zone.run`, `zoneDelegate.invokeTask`.
 *
 * This import should be commented out in production mode because it will have a negative impact
 * on performance if an error is thrown.
 */
// import 'zone.js/dist/zone-error';  // Included with Angular CLI.
