import { Route } from './types';

export const INITIAL_ROUTES: Partial<Route>[] = [
  {
    name: "Rural East-Line (Kolar Connect)",
    stops: [
      { id: 'klr', name: "Kolar Bus Stand", avgMinutesFromPrev: 0 },
      { id: 'mgv', name: "Muthur Village", avgMinutesFromPrev: 20 },
      { id: 'skv', name: "Shilpa Khotta", avgMinutesFromPrev: 15 },
      { id: 'bgv', name: "Bangalore East", avgMinutesFromPrev: 45 },
    ]
  },
  {
    name: "Grama-Connect (South Loop)",
    stops: [
      { id: 'mys', name: "Mysuru City", avgMinutesFromPrev: 0 },
      { id: 'kpv', name: "Kadakola Pura", avgMinutesFromPrev: 18 },
      { id: 'njn', name: "Nanjangud Town", avgMinutesFromPrev: 12 },
      { id: 'hdv', name: "Hullahalli Devi", avgMinutesFromPrev: 22 },
    ]
  }
];
