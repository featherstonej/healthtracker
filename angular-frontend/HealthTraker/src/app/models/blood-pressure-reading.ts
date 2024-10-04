import { User } from './user';

export interface BloodPressureReading {
    bloodPressureReadingId: number;
    readingDate: Date;
    systolic: number;
    diastolic: number;
    heartRate: number;
    userHolder: User;
}
