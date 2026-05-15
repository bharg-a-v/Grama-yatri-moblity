export interface Stop {
  id: string;
  name: string;
  avgMinutesFromPrev: number;
}

export interface Route {
  id: string;
  name: string;
  stops: Stop[];
  createdAt: any;
}

export interface Ping {
  id: string;
  routeId: string;
  stopId: string;
  userId: string;
  userName: string;
  timestamp: any;
  type: 'arrival' | 'passed';
}

export interface Alert {
  id: string;
  routeId: string;
  userId: string;
  userName: string;
  message: string;
  timestamp: any;
}
