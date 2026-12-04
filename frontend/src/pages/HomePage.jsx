import React from 'react';
import { Link } from 'react-router-dom';
import { Navigation, Camera, Video, ArrowRight, ShieldCheck, Zap, Clock, MapPin, Layers } from 'lucide-react';
import GoogleMapViewer from '../components/map/GoogleMapViewer';

export default function HomePage() {
  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-8">
      {/* Hero Section */}
      <div className="app-card subtle-road-pattern p-8 md:p-10 border border-slate-200 shadow-sm relative overflow-hidden">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-brand-50 border border-brand-100 text-brand-700 text-xs font-semibold">
            <Zap className="w-3.5 h-3.5" />
            <span>Intelligent Route & Traffic Platform</span>
          </div>

          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 leading-tight">
            Smarter routes for everyday travel
          </h1>

          <p className="text-slate-600 text-base leading-relaxed">
            Find a better route using live Google traffic information combined with computer vision vehicle detection and quantum route optimization.
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/route-optimize"
              className="inline-flex items-center space-x-2 px-5 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm transition shadow-md shadow-brand-600/20"
            >
              <Navigation className="w-4 h-4 fill-white" />
              <span>Open Route Planner</span>
              <ArrowRight className="w-4 h-4 ml-1" />
            </Link>

            <Link
              to="/analysis/image"
              className="inline-flex items-center space-x-2 px-4 py-3 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold text-sm transition shadow-xs"
            >
              <Camera className="w-4 h-4 text-slate-500" />
              <span>Analyze a Photo</span>
            </Link>

            <Link
              to="/analysis/video"
              className="inline-flex items-center space-x-2 px-4 py-3 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold text-sm transition shadow-xs"
            >
              <Video className="w-4 h-4 text-slate-500" />
              <span>Analyze a Video</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Live Google Map Section Right on Home */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900 flex items-center space-x-2">
              <Layers className="w-5 h-5 text-brand-600" />
              <span>Live Traffic & Quantum Navigation Map</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live Google Maps layer with dynamic traffic, corridor presets, and animated trip simulation
            </p>
          </div>
          <Link 
            to="/route-optimize" 
            className="text-xs font-bold text-brand-600 hover:text-brand-700 flex items-center space-x-1"
          >
            <span>Advanced Route Search</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <GoogleMapViewer selectedPath={["A", "D", "E", "F"]} />
      </div>

      {/* Feature Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
        <div className="app-card app-card-hover p-6 space-y-3">
          <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
            <Navigation className="w-5 h-5" />
          </div>
          <h3 className="text-base font-bold text-slate-900">Traffic-Aware Navigation</h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Combines Google Maps routes with traffic observations to select the route with the lowest congestion delay.
          </p>
        </div>

        <div className="app-card app-card-hover p-6 space-y-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
            <Camera className="w-5 h-5" />
          </div>
          <h3 className="text-base font-bold text-slate-900">Photo Traffic Analysis</h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Upload any road image to count vehicles, classify cars vs trucks, and assess overall traffic level.
          </p>
        </div>

        <div className="app-card app-card-hover p-6 space-y-3">
          <div className="w-11 h-11 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600">
            <Video className="w-5 h-5" />
          </div>
          <h3 className="text-base font-bold text-slate-900">Video Flow Tracking</h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Upload traffic video clips to measure vehicle flow, queue buildup, and average movement speed.
          </p>
        </div>
      </div>
    </div>
  );
}
