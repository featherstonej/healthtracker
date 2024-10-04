import { User } from './user';

export interface GlucoseReading {
    glucoseReadingId: number;
    readingDate: Date;
    glucoseReading: number;
    beforeMeal: boolean;
    tooMuchFood: boolean;
    notEnoughFood: boolean;
    userHolder: User;
}
