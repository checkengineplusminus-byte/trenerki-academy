import {supabase} from '../supabase';
import type {Locale} from './studyClient';

type Course={slug:string;title:string;lang:Locale;until:string};
export type NorwayPurchase=Course&{lessons?:number;stages?:number;hasRecord?:boolean};
export type TheoryRecord=Pick<Course,'slug'|'title'|'lang'>&{id:string;completedAt:string};
type Overview={courses:NorwayPurchase[];records:TheoryRecord[]|null};

export const learningLabels={
 pl:{lessons:'Lekcje',stages:'Zdane egzaminy działów',until:'Dostęp do',open:'Otwórz kurs',resume:'Kontynuuj naukę',review:'Powtórz od pierwszej lekcji',record:'Potwierdzenie ukończenia teorii',error:'Nie udało się pobrać dokumentu. Spróbuj ponownie.'},
 nb:{lessons:'Leksjoner',stages:'Beståtte trinnprøver',until:'Tilgang til',open:'Åpne kurset',resume:'Fortsett kurset',review:'Repeter fra første leksjon',record:'Bekreftelse på fullført teoridel',error:'Kunne ikke laste ned dokumentet. Prøv igjen.'},
 en:{lessons:'Lessons',stages:'Stage exams passed',until:'Access until',open:'Open course',resume:'Continue learning',review:'Review from lesson one',record:'Theory completion record',error:'Could not download the record. Please try again.'}
};

export async function myNorwayLearning():Promise<Overview>{
 const {data,error}=await supabase.rpc('ta_no_my_learning');
 if(!error&&Array.isArray(data?.courses)&&Array.isArray(data?.records))return data;
 // During migration or an outage, retain course access without displaying false zeroes.
 const fallback=await supabase.rpc('ta_no_my_purchases');
 if(fallback.error||!Array.isArray(fallback.data))throw Error('Nie udało się pobrać norweskich kursów.');
 return {courses:fallback.data,records:null};
}
