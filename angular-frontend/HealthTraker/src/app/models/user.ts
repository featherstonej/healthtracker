import { BloodType } from './blood-type';
import { GlucoseReading } from './glucose-reading';
import { BloodPressureReading } from './blood-pressure-reading';

export interface User {
    userId: number;
    firstName: string;
    lastName: string;
    email: string;
    userPassword: string;
    dateOfBirth: Date;
    bloodTypeHolder: BloodType;
    glucoseReadings: GlucoseReading[];
    bloodPressureReadings: BloodPressureReading[];
}
