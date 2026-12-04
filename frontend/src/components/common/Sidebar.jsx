import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  Home, Navigation, Camera, Video, LocateFixed, Clock, Info, 
  Network, Sliders, GitCompare, BarChart3, Cpu 
} from 'lucide-react';

const mainNavItems = [
  { path: '/', label: 'Home', icon: Home },
  { path: '/route-optimize', label: 'Live Maps & Routing', icon: Navigation },
  { path: '/analysis/image', label: 'Analyze Photo', icon: Camera },
  { path: '/analysis/video', label: 'Analyze Video', icon: Video },
  { path: '/gps', label: 'GPS', icon: LocateFixed },
  { path: '/history', label: 'History', icon: Clock },
  { path: '/about', label: 'About', icon: Info },
];

const researchNavItems = [
  { path: '/network', label: 'Traffic Network', icon: Network },
  { path: '/signal-optimize', label: 'Signal Optimization', icon: Sliders },
  { path: '/compare', label: 'Classical vs QAOA', icon: GitCompare },
  { path: '/experiments', label: 'Experiment Results', icon: BarChart3 },
];

export default function Sidebar({ researchMode }) {
  return (
    <>
      <aside className="hidden md:flex w-64 bg-white border-r border-slate-200 min-h-[calc(100vh-4rem)] flex-col p-4 shrink-0">
      {/* Consumer Navigation */}
      <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider px-3 mb-2 font-mono">
        Menu
      </div>
      <nav className="space-y-1 flex-1">
        {mainNavItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  isActive
                    ? 'bg-brand-50 text-brand-700 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}

        {/* Research Mode Unlocked Tools */}
        {researchMode && (
          <div className="pt-6 mt-6 border-t border-slate-200">
            <div className="flex items-center space-x-1.5 text-xs font-semibold text-purple-700 uppercase tracking-wider px-3 mb-2 font-mono">
              <Cpu className="w-3.5 h-3.5" />
              <span>Research Mode</span>
            </div>
            {researchNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) =>
                    `flex items-center space-x-3 px-3 py-2 rounded-xl text-xs font-medium transition ${
                      isActive
                        ? 'bg-purple-50 text-purple-700 font-semibold border border-purple-200'
                        : 'text-slate-600 hover:text-purple-900 hover:bg-purple-50/50'
                    }`
                  }
                >
                  <Icon className="w-3.5 h-3.5 text-purple-600" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        )}
      </nav>

      {/* Footer Info */}
      <div className="pt-4 border-t border-slate-200 text-xs text-slate-400">
        <p className="font-medium text-slate-600">Q-DRIVE v1.0</p>
        <p className="text-[11px] mt-0.5">Traffic & Route Platform</p>
      </div>
    </aside>

    {/* Mobile Top Navigation Strip */}
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-slate-200 px-2 py-1.5 flex items-center justify-around overflow-x-auto shadow-lg">
      {mainNavItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center px-2 py-1 rounded-lg text-[10px] font-medium shrink-0 ${
                isActive ? 'text-brand-700 bg-brand-50 font-semibold' : 'text-slate-600'
              }`
            }
          >
            <Icon className="w-4 h-4 mb-0.5" />
            <span className="truncate max-w-[68px]">{item.label.split(' ')[0]}</span>
          </NavLink>
        );
      })}
    </div>
    </>
  );
}
