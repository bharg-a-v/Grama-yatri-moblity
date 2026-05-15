import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Bus, 
  MapPin, 
  Clock, 
  AlertTriangle, 
  User, 
  LogOut, 
  ChevronRight, 
  ArrowRight,
  Send,
  Navigation,
  Activity,
  Zap,
  Info
} from 'lucide-react';
import { 
  auth, 
  db, 
  signIn, 
  signOut, 
  OperationType, 
  handleFirestoreError 
} from './lib/firebase';
import { 
  onSnapshot, 
  collection, 
  query, 
  orderBy, 
  limit, 
  addDoc, 
  serverTimestamp
} from 'firebase/firestore';
import { formatDistanceToNow } from 'date-fns';
import { Route, Ping, Alert } from './types';
import { INITIAL_ROUTES } from './constants';

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [selectedRoute, setSelectedRoute] = useState<Route | null>(null);
  const [pings, setPings] = useState<Ping[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);

  // Auth Listener
  useEffect(() => {
    return auth.onAuthStateChanged((u) => {
      setUser(u);
      setLoading(false);
    });
  }, []);

  // Fetch Routes and Seed if necessary
  useEffect(() => {
    if (!user) {
      setRoutes([]);
      return;
    }
    
    const q = query(collection(db, 'routes'));
    return onSnapshot(q, async (snapshot) => {
      if (snapshot.empty) {
        for (const r of INITIAL_ROUTES) {
          try {
            await addDoc(collection(db, 'routes'), {
              ...r,
              createdAt: serverTimestamp()
            });
          } catch (e) {
            console.error("Seeding failed", e);
          }
        }
      }
      const routeData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Route));
      setRoutes(routeData);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'routes'));
  }, [user]);

  // Fetch Pings and Alerts for selected route
  useEffect(() => {
    if (!selectedRoute) return;

    const pingsQ = query(
      collection(db, `routes/${selectedRoute.id}/pings`),
      orderBy('timestamp', 'desc'),
      limit(10)
    );
    const alertsQ = query(
      collection(db, `routes/${selectedRoute.id}/alerts`),
      orderBy('timestamp', 'desc'),
      limit(5)
    );

    const unsubPings = onSnapshot(pingsQ, (snapshot) => {
      setPings(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Ping)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, `routes/${selectedRoute.id}/pings`));

    const unsubAlerts = onSnapshot(alertsQ, (snapshot) => {
      setAlerts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Alert)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, `routes/${selectedRoute.id}/alerts`));

    return () => {
      unsubPings();
      unsubAlerts();
    };
  }, [selectedRoute]);

  const latestPing = useMemo(() => pings[0] || null, [pings]);

  const calculateETA = (targetStopId: string) => {
    if (!latestPing || !selectedRoute) return null;
    
    const stops = selectedRoute.stops;
    const pingStopIndex = stops.findIndex(s => s.id === latestPing.stopId);
    const targetStopIndex = stops.findIndex(s => s.id === targetStopId);

    if (pingStopIndex === -1 || targetStopIndex === -1 || targetStopIndex <= pingStopIndex) {
      return null;
    }

    let totalMinutes = 0;
    for (let i = pingStopIndex + 1; i <= targetStopIndex; i++) {
      totalMinutes += stops[i].avgMinutesFromPrev;
    }

    const pingTime = latestPing.timestamp?.toDate() || new Date();
    const now = new Date();
    const minutesSincePing = Math.floor((now.getTime() - pingTime.getTime()) / 60000);
    const remainingMinutes = Math.max(0, totalMinutes - minutesSincePing);

    return remainingMinutes;
  };

  const sendPing = async (stopId: string, type: 'arrival' | 'passed') => {
    if (!user || !selectedRoute) return;
    try {
      await addDoc(collection(db, `routes/${selectedRoute.id}/pings`), {
        routeId: selectedRoute.id,
        stopId,
        userId: user.uid,
        userName: user.displayName || 'Neighbor',
        timestamp: serverTimestamp(),
        type
      });
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, `routes/${selectedRoute.id}/pings`);
    }
  };

  const sendAlert = async (message: string) => {
    if (!user || !selectedRoute || !message.trim()) return;
    try {
      await addDoc(collection(db, `routes/${selectedRoute.id}/alerts`), {
        routeId: selectedRoute.id,
        userId: user.uid,
        userName: user.displayName || 'Neighbor',
        message,
        timestamp: serverTimestamp()
      });
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, `routes/${selectedRoute.id}/alerts`);
    }
  };

  if (loading) return <LoadingSpinner />;
  if (!user) return <AuthScreen onLogin={signIn} />;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900 overflow-hidden">
      {/* Header */}
      <header className="bg-emerald-600 text-white p-4 md:p-6 flex justify-between items-center shadow-md relative z-10">
        <div className="flex items-center gap-3">
          <div className="bg-white text-emerald-600 px-2 py-1 rounded-lg font-black text-xl italic tracking-tighter">GG</div>
          <div>
            <h1 className="text-xl md:text-2xl font-black tracking-tight flex items-center gap-2">
              GramaGati
            </h1>
            <p className="text-[10px] text-emerald-100 uppercase font-black tracking-widest opacity-80">Rural Momentum Hub</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden sm:flex flex-col items-end">
            <span className="text-[10px] font-black text-emerald-200 uppercase tracking-widest">Network Status</span>
            <div className="flex items-center gap-2 bg-emerald-700/50 px-3 py-1 rounded-full border border-emerald-500/30">
               <span className={`w-2 h-2 rounded-full animate-pulse ${latestPing ? 'bg-red-400' : 'bg-slate-400'}`} />
               <span className="text-[10px] font-mono font-bold uppercase">{latestPing ? 'Live Tracking' : 'Idle'}</span>
            </div>
          </div>
          <button onClick={() => signOut()} className="p-2 hover:bg-emerald-500 rounded-xl transition-colors">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Grid */}
      <main className="flex-1 flex flex-col lg:flex-row overflow-hidden p-4 md:p-6 gap-6">
        {!selectedRoute ? (
          <RouteSelector routes={routes} onSelect={setSelectedRoute} />
        ) : (
          <div className="flex-1 flex flex-col lg:flex-row gap-6 overflow-hidden">
            {/* Left Panel */}
            <aside className="w-full lg:w-[400px] flex flex-col gap-6 overflow-y-auto pr-2 pb-6 lg:pb-0">
               {/* Summary Card */}
               <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-[2rem] border border-slate-200 p-8 shadow-sm"
               >
                 <div className="flex justify-between items-start mb-6">
                   <h2 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Live Summary</h2>
                   <Activity className="w-4 h-4 text-emerald-500" />
                 </div>
                 <div className="flex justify-between items-end">
                   <div>
                     <div className="text-5xl font-black text-slate-900 tracking-tighter tabular-nums leading-none">
                       {calculateETA(selectedRoute.stops[selectedRoute.stops.length-1].id) || '--'}
                       <span className="text-xl ml-1">min</span>
                     </div>
                     <p className="text-xs font-bold text-slate-400 uppercase mt-2 tracking-wide">
                       To <span className="text-slate-950">{selectedRoute.stops[selectedRoute.stops.length-1].name}</span>
                     </p>
                   </div>
                   <div className="p-4 bg-emerald-50 text-emerald-600 rounded-3xl">
                     <Bus className="w-8 h-8" />
                   </div>
                 </div>
                 <div className="mt-8 pt-8 border-t border-slate-100 flex justify-between items-center">
                    <div className="flex flex-col">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Active Route</span>
                      <span className="text-sm font-bold text-slate-700">{selectedRoute.name}</span>
                    </div>
                    <button 
                      onClick={() => setSelectedRoute(null)}
                      className="text-[10px] font-black text-emerald-600 uppercase hover:underline"
                    >
                      Change
                    </button>
                 </div>
               </motion.div>

               {/* Community Alert Feed */}
               <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="bg-white rounded-[2rem] border border-slate-200 p-8 flex-1 flex flex-col shadow-sm"
               >
                 <h2 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-6">Community Alerts</h2>
                 <div className="flex-1 space-y-4 overflow-y-auto">
                   <AnimatePresence mode="popLayout">
                    {alerts.length > 0 ? (
                      alerts.map(alert => (
                        <motion.div 
                          key={alert.id}
                          layout
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          className="p-4 bg-orange-50 border border-orange-100 rounded-2xl"
                        >
                          <p className="text-sm font-bold text-slate-800 leading-tight">"{alert.message}"</p>
                          <div className="flex items-center gap-2 mt-2 opacity-50">
                            <User className="w-3 h-3" />
                            <span className="text-[10px] font-black uppercase tracking-widest">{alert.userName} • {formatDistanceToNow(alert.timestamp?.toDate() || new Date())} ago</span>
                          </div>
                        </motion.div>
                      ))
                    ) : (
                      <div className="flex flex-col items-center justify-center py-10 opacity-30 text-center gap-2">
                        <Info className="w-8 h-8" />
                        <p className="text-xs font-black uppercase tracking-widest leading-none">No active alerts</p>
                        <p className="text-[10px]">Everything looks clear today.</p>
                      </div>
                    )}
                   </AnimatePresence>
                 </div>
                 <div className="pt-6 mt-6 border-t border-slate-100">
                    <AlertInput onSubmit={sendAlert} />
                 </div>
               </motion.div>

               {/* Large Call to Action */}
               <motion.button
                whileHover={{ scale: 1.02, y: -5 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => sendPing(selectedRoute.stops[0].id, 'arrival')}
                className="bg-orange-500 hover:bg-orange-600 text-white p-8 rounded-[2.5rem] shadow-[0_20px_50px_rgba(249,115,22,0.3)] flex flex-col items-center text-center gap-2 group transition-all"
               >
                 <Bus className="w-10 h-10 group-hover:rotate-12 transition-transform duration-500" />
                 <div>
                   <h3 className="text-xl font-black italic tracking-tighter uppercase">I SEE THE BUS</h3>
                   <p className="text-[10px] font-black uppercase tracking-widest opacity-80">Update the community log</p>
                 </div>
               </motion.button>
            </aside>

            {/* Right Panel: Tracker */}
            <section className="flex-1 bg-white rounded-[2.5rem] border border-slate-200 overflow-hidden flex flex-col shadow-sm">
                <div className="p-6 md:p-8 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                  <h2 className="font-black italic text-2xl tracking-tighter text-slate-800 uppercase">Live Route Tracker</h2>
                  <div className="flex gap-4">
                     <Legend label="Live" color="bg-emerald-500" />
                     <Legend label="Future" color="bg-slate-200" />
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto p-6 md:p-10 relative">
                   <div className="absolute left-[47px] top-10 bottom-10 w-1 bg-slate-100 rounded-full" />
                   <div className="space-y-12 relative z-10">
                      {selectedRoute.stops.map((stop, idx) => {
                        const isCurrent = latestPing?.stopId === stop.id;
                        const eta = calculateETA(stop.id);
                        const isPassed = pings.some(p => {
                          const sIdx = selectedRoute.stops.findIndex(s => s.id === p.stopId);
                          return sIdx >= idx;
                        });

                        return (
                          <TrackerItem 
                            key={stop.id}
                            stop={stop}
                            isCurrent={isCurrent}
                            isPassed={isPassed}
                            eta={eta}
                            onPing={() => sendPing(stop.id, 'arrival')}
                          />
                        );
                      })}
                   </div>
                </div>
            </section>
          </div>
        )}
      </main>

      {/* Persistent Footer */}
      <footer className="bg-white border-t border-slate-200 px-6 py-4 flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-6 overflow-x-auto w-full sm:w-auto pb-2 sm:pb-0">
          <Badge label="GramaGati Verified" color="bg-emerald-100 text-emerald-700" />
          <Badge label="Collective Sync" color="bg-blue-100 text-blue-700" />
          <Badge label="Rural AI Lab" color="bg-purple-100 text-purple-700" />
        </div>
        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 italic">
          Empowering 1,200+ villagers today
        </p>
      </footer>
    </div>
  );
}

// Sub-components

function LoadingSpinner() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <motion.div 
        animate={{ rotate: 360 }}
        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
      >
        <Zap className="w-12 h-12 text-emerald-600" />
      </motion.div>
    </div>
  );
}

function AuthScreen({ onLogin }: { onLogin: () => void }) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center overflow-hidden">
      <div className="absolute top-0 inset-x-0 h-[60vh] bg-emerald-500/10 blur-[120px] rounded-full -translate-y-1/2" />
      <motion.div 
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 max-w-md w-full space-y-10"
      >
        <div className="space-y-6">
          <div className="w-24 h-24 bg-emerald-600 text-white rounded-[2.5rem] mx-auto flex items-center justify-center rotate-3 shadow-[0_32px_64px_rgba(5,150,105,0.3)] border-4 border-white">
            <Bus className="w-12 h-12" />
          </div>
          <div className="space-y-2">
            <h1 className="text-6xl font-black italic tracking-tighter leading-tight text-slate-900 uppercase">
              Grama<span className="text-emerald-600">Gati</span>
            </h1>
            <p className="text-slate-500 text-xs font-black uppercase tracking-[0.3em]">Rural Real-Time Transit Log</p>
          </div>
        </div>

        <div className="bg-white p-10 rounded-[3rem] shadow-xl border border-slate-100 space-y-8">
          <p className="text-slate-600 text-sm font-medium leading-relaxed">
            Stop waiting for hours. Start tracking with your neighbors. Join the community powered transit revolution.
          </p>
          <button 
            onClick={onLogin}
            className="w-full bg-slate-900 border-2 border-slate-900 text-white py-5 rounded-2xl font-black text-lg transition-all hover:bg-black flex items-center justify-center gap-3 group"
          >
            <div className="p-1 bg-white/20 rounded-full group-hover:scale-110 transition-transform">
              <User className="w-4 h-4 text-white" />
            </div>
            Login via Google
          </button>
        </div>

        <div className="grid grid-cols-3 gap-6 pt-6">
           <AuthStat val="100%" label="Shared" />
           <AuthStat val="REAL" label="Time" />
           <AuthStat val="FREE" label="Access" />
        </div>
      </motion.div>
    </div>
  );
}

function RouteSelector({ routes, onSelect }: { routes: Route[], onSelect: (r: Route) => void }) {
  return (
    <div className="w-full max-w-5xl mx-auto space-y-10 py-10">
      <div className="text-center space-y-3">
        <h2 className="text-4xl font-black text-slate-900 tracking-tighter italic uppercase underline decoration-emerald-500 decoration-8 underline-offset-8">Select Your Transit Route</h2>
        <p className="text-slate-500 font-medium">Join a live tracker to see current bus positions and ETAs.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {routes.map((route, i) => (
          <motion.button
            key={route.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            whileHover={{ y: -8 }}
            onClick={() => onSelect(route)}
            className="group bg-white p-10 rounded-[3rem] border border-slate-200 text-left flex justify-between items-center transition-all hover:border-emerald-500/50 shadow-sm"
          >
            <div className="space-y-6">
               <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Navigation className="w-7 h-7" />
               </div>
               <div>
                  <h3 className="text-2xl font-black text-slate-800 tracking-tight leading-none group-hover:text-emerald-700 transition-colors uppercase italic">{route.name}</h3>
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-2">
                    {route.stops.length} Major Transit Stops
                  </p>
               </div>
            </div>
            <div className="p-4 bg-slate-50 text-slate-400 rounded-3xl group-hover:bg-emerald-600 group-hover:text-white transition-all">
               <ChevronRight className="w-8 h-8" />
            </div>
          </motion.button>
        ))}
      </div>
    </div>
  );
}

interface TrackerItemProps {
  stop: any;
  isCurrent: boolean;
  isPassed: boolean;
  eta: number | null;
  onPing: () => void | Promise<void>;
  key?: React.Key;
}

function TrackerItem({ stop, isCurrent, isPassed, eta, onPing }: TrackerItemProps) {
  return (
    <div className={`flex items-center gap-10 transition-all duration-700 ${!isPassed && !isCurrent ? 'opacity-40 grayscale' : ''}`}>
      {/* Bullet */}
      <div className="relative flex-shrink-0">
        {isCurrent ? (
          <div className="w-12 h-12 rounded-full bg-emerald-600 ring-8 ring-white shadow-2xl flex items-center justify-center z-20 relative border-2 border-emerald-500">
             <Bus className="w-6 h-6 text-white" />
             <div className="absolute inset-0 rounded-full bg-emerald-600 animate-ping opacity-20 -z-10" />
          </div>
        ) : isPassed ? (
          <div className="w-12 h-12 rounded-full bg-slate-800 ring-4 ring-white shadow-md flex items-center justify-center z-20 relative">
             <div className="w-2.5 h-2.5 rounded-full bg-white" />
          </div>
        ) : (
          <div className="w-12 h-12 rounded-full bg-white border-2 border-slate-200 ring-4 ring-white flex items-center justify-center z-20 relative">
             <div className="w-2 h-2 rounded-full bg-slate-200" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className={`flex-1 flex items-center justify-between p-7 rounded-[2rem] border transition-all ${
        isCurrent 
          ? 'bg-emerald-50 border-emerald-100 shadow-sm' 
          : 'bg-white border-slate-100 hover:border-slate-200'
      }`}>
        <div className="space-y-1">
          <h4 className={`text-xl font-black uppercase tracking-tight italic ${isCurrent ? 'text-emerald-900' : 'text-slate-800'}`}>
            {stop.name}
          </h4>
          <div className="flex gap-4">
            {isCurrent && (
              <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest flex items-center gap-1">
                <Activity className="w-3 h-3" /> AT THIS STOP
              </span>
            )}
            {eta !== null && (
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                ETA <span className="text-emerald-600 font-black">{eta} MINS</span>
              </span>
            )}
          </div>
        </div>

        <button 
          onClick={onPing}
          className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-all border ${
            isCurrent 
              ? 'bg-emerald-600 border-emerald-600 text-white' 
              : 'bg-white border-slate-200 text-slate-400 hover:text-emerald-600 hover:border-emerald-600 shadow-sm'
          }`}
        >
          {isCurrent ? 'VERIFIED' : 'PINGED'}
        </button>
      </div>
    </div>
  );
}

function AlertInput({ onSubmit }: { onSubmit: (val: string) => void }) {
  const [val, setVal] = useState('');
  return (
    <div className="flex gap-2">
      <input 
        value={val}
        onChange={e => setVal(e.target.value)}
        type="text" 
        placeholder="Report issue (e.g. flat tire)..."
        className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-5 py-4 text-sm focus:outline-none focus:border-emerald-500/50 font-medium"
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            onSubmit(val);
            setVal('');
          }
        }}
      />
      <button 
        onClick={() => { onSubmit(val); setVal(''); }}
        className="p-4 bg-slate-900 text-white rounded-2xl hover:bg-black transition-colors"
      >
        <Send className="w-5 h-5" />
      </button>
    </div>
  );
}

function Legend({ label, color }: { label: string, color: string }) {
  return (
    <div className="flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase tracking-widest">
      <div className={`w-2.5 h-2.5 rounded-full ${color}`} /> {label}
    </div>
  );
}

function Badge({ label, color }: { label: string, color: string }) {
  return (
    <span className={`px-2.5 py-1 rounded text-[10px] font-black uppercase tracking-widest shrink-0 ${color}`}>
      {label}
    </span>
  );
}

function AuthStat({ val, label }: { val: string, label: string }) {
  return (
     <div className="space-y-1">
        <p className="font-black text-slate-950 text-2xl tracking-tighter italic">{val}</p>
        <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">{label}</p>
     </div>
  );
}
