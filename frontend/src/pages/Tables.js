import React, { useState, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { CalendarIcon, ClockIcon, UserGroupIcon, MapPinIcon, StarIcon } from '@heroicons/react/24/outline';

const Tables = () => {
  const [tables, setTables] = useState([]);
  const [timeSlots, setTimeSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    date: '',
    startTime: '',
    endTime: '',
    partySize: '',
    area: '',
    features: []
  });

  useEffect(() => {
    fetchTables();
  }, []);

  const fetchTables = async () => {
    try {
      const response = await axios.get('/api/tables');
      setTables(response.data.data);
    } catch (error) {
      toast.error('Failed to fetch tables');
    } finally {
      setLoading(false);
    }
  };

  const fetchTimeSlots = async () => {
    if (!filters.date || !filters.startTime || !filters.endTime || !filters.partySize) {
      return;
    }

    try {
      const params = new URLSearchParams({
        date: filters.date,
        startTime: filters.startTime,
        endTime: filters.endTime,
        partySize: filters.partySize
      });
      
      if (filters.area) params.append('area', filters.area);
      
      const response = await axios.get(`/api/timeslots?${params}`);
      setTimeSlots(response.data.data);
    } catch (error) {
      toast.error('Failed to fetch time slots');
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const handleSearch = () => {
    fetchTimeSlots();
  };

  const getFeatureIcon = (feature) => {
    const icons = {
      'window-view': '🌅',
      'quiet-area': '🤫',
      'romantic': '💕',
      'family-friendly': '👨‍👩‍👧‍👦',
      'bar-seating': '🍸',
      'garden-view': '🌺'
    };
    return icons[feature] || '✨';
  };

  const getAreaIcon = (area) => {
    const icons = {
      'indoor': '🏠',
      'outdoor': '🌳',
      'private': '🔒'
    };
    return icons[area] || '📍';
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Browse Tables</h1>
          <p className="mt-2 text-gray-600">Find the perfect table for your dining experience</p>
        </div>

        {/* Search Filters */}
        <div className="bg-white rounded-lg shadow mb-8">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-medium text-gray-900">Search & Filters</h2>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Date</label>
                <input
                  type="date"
                  value={filters.date}
                  onChange={(e) => handleFilterChange('date', e.target.value)}
                  className="input"
                  min={new Date().toISOString().split('T')[0]}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Start Time</label>
                <input
                  type="time"
                  value={filters.startTime}
                  onChange={(e) => handleFilterChange('startTime', e.target.value)}
                  className="input"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">End Time</label>
                <input
                  type="time"
                  value={filters.endTime}
                  onChange={(e) => handleFilterChange('endTime', e.target.value)}
                  className="input"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Party Size</label>
                <select
                  value={filters.partySize}
                  onChange={(e) => handleFilterChange('partySize', e.target.value)}
                  className="input"
                >
                  <option value="">Select party size</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(size => (
                    <option key={size} value={size}>{size} {size === 1 ? 'person' : 'people'}</option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Area</label>
                <select
                  value={filters.area}
                  onChange={(e) => handleFilterChange('area', e.target.value)}
                  className="input"
                >
                  <option value="">All areas</option>
                  <option value="indoor">Indoor</option>
                  <option value="outdoor">Outdoor</option>
                  <option value="private">Private</option>
                </select>
              </div>
              
              <div className="flex items-end">
                <button
                  onClick={handleSearch}
                  className="btn-primary w-full"
                  disabled={!filters.date || !filters.startTime || !filters.endTime || !filters.partySize}
                >
                  Search Availability
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Tables Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tables.map((table) => (
            <div key={table._id} className="bg-white rounded-lg shadow overflow-hidden">
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-semibold text-gray-900">
                    Table {table.tableNumber}
                  </h3>
                  <span className="text-2xl">{getAreaIcon(table.area)}</span>
                </div>
                
                <div className="space-y-3 mb-4">
                  <div className="flex items-center text-sm text-gray-600">
                    <UserGroupIcon className="h-4 w-4 mr-2" />
                    <span>Capacity: {table.capacity} people</span>
                  </div>
                  
                  <div className="flex items-center text-sm text-gray-600">
                    <MapPinIcon className="h-4 w-4 mr-2" />
                    <span className="capitalize">{table.area} area</span>
                  </div>
                  
                  {table.pricePerPerson > 0 && (
                    <div className="flex items-center text-sm text-gray-600">
                      <span className="font-medium">${table.pricePerPerson}</span>
                      <span className="ml-1">per person</span>
                    </div>
                  )}
                </div>
                
                {table.specialFeatures && table.specialFeatures.length > 0 && (
                  <div className="mb-4">
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Special Features</h4>
                    <div className="flex flex-wrap gap-2">
                      {table.specialFeatures.map((feature) => (
                        <span
                          key={feature}
                          className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-primary-100 text-primary-800"
                        >
                          {getFeatureIcon(feature)} {feature.replace('-', ' ')}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                
                {table.description && (
                  <p className="text-sm text-gray-600 mb-4">{table.description}</p>
                )}
                
                <button
                  className="btn-primary w-full"
                  onClick={() => {
                    // Set filters for this table
                    setFilters(prev => ({
                      ...prev,
                      partySize: table.capacity.toString()
                    }));
                    toast.success(`Table ${table.tableNumber} selected. Please set date and time above.`);
                  }}
                >
                  Select This Table
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Available Time Slots */}
        {timeSlots.length > 0 && (
          <div className="mt-8 bg-white rounded-lg shadow">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-medium text-gray-900">Available Time Slots</h2>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {timeSlots.map((slot) => (
                  <div key={slot._id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-medium text-gray-900">
                        Table {slot.tableId?.tableNumber}
                      </h3>
                      <span className="text-sm text-gray-500">
                        {slot.tableId?.area}
                      </span>
                    </div>
                    
                    <div className="space-y-2 text-sm text-gray-600">
                      <div className="flex items-center">
                        <CalendarIcon className="h-4 w-4 mr-2" />
                        <span>{slot.formattedDate}</span>
                      </div>
                      
                      <div className="flex items-center">
                        <ClockIcon className="h-4 w-4 mr-2" />
                        <span>{slot.startTime} - {slot.endTime}</span>
                      </div>
                      
                      <div className="flex items-center">
                        <UserGroupIcon className="h-4 w-4 mr-2" />
                        <span>Up to {slot.maxPartySize} people</span>
                      </div>
                    </div>
                    
                    <button
                      className="btn-primary w-full mt-3"
                      onClick={() => {
                        // Navigate to reservation page or open modal
                        toast.success(`Time slot selected! Proceed to make reservation.`);
                      }}
                    >
                      Book This Time
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Tables; 