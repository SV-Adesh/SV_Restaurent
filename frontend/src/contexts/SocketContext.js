import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import toast from 'react-hot-toast';

const SocketContext = createContext();

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const { user, isAuthenticated } = useAuth();

  useEffect(() => {
    if (isAuthenticated && user) {
      // Connect to socket server
      const newSocket = io(process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000', {
        auth: {
          token: localStorage.getItem('token')
        }
      });

      // Connection events
      newSocket.on('connect', () => {
        console.log('Connected to socket server');
        setIsConnected(true);
      });

      newSocket.on('disconnect', () => {
        console.log('Disconnected from socket server');
        setIsConnected(false);
      });

      newSocket.on('connect_error', (error) => {
        console.error('Socket connection error:', error);
        setIsConnected(false);
      });

      // Reservation events
      newSocket.on('reservation:created', (data) => {
        if (user.role === 'staff') {
          toast.success(`New reservation created for table ${data.tableId}`);
        }
      });

      newSocket.on('reservation:updated', (data) => {
        if (user.role === 'staff') {
          toast.success(`Reservation updated for table ${data.tableId}`);
        }
      });

      newSocket.on('reservation:cancelled', (data) => {
        if (user.role === 'staff') {
          toast.success(`Reservation cancelled for table ${data.tableId}`);
        }
      });

      newSocket.on('reservation:statusUpdated', (data) => {
        if (user.role === 'staff') {
          toast.success(`Reservation status updated to ${data.status}`);
        }
      });

      // Time slot events
      newSocket.on('timeslot:created', (data) => {
        if (user.role === 'staff') {
          toast.success('New time slot created');
        }
      });

      newSocket.on('timeslot:updated', (data) => {
        if (user.role === 'staff') {
          toast.success('Time slot updated');
        }
      });

      // Table events
      newSocket.on('table:created', (data) => {
        if (user.role === 'staff') {
          toast.success('New table created');
        }
      });

      newSocket.on('table:updated', (data) => {
        if (user.role === 'staff') {
          toast.success('Table updated');
        }
      });

      // User events
      newSocket.on('user:created', (data) => {
        if (user.role === 'staff') {
          toast.success('New user registered');
        }
      });

      newSocket.on('user:updated', (data) => {
        if (user.role === 'staff') {
          toast.success('User updated');
        }
      });

      setSocket(newSocket);

      // Cleanup on unmount
      return () => {
        newSocket.close();
      };
    } else {
      // Disconnect if not authenticated
      if (socket) {
        socket.close();
        setSocket(null);
        setIsConnected(false);
      }
    }
  }, [isAuthenticated, user]);

  // Emit events
  const emitReservationCreated = (data) => {
    if (socket && isConnected) {
      socket.emit('reservation:created', data);
    }
  };

  const emitReservationUpdated = (data) => {
    if (socket && isConnected) {
      socket.emit('reservation:updated', data);
    }
  };

  const emitReservationCancelled = (data) => {
    if (socket && isConnected) {
      socket.emit('reservation:cancelled', data);
    }
  };

  const emitTimeSlotCreated = (data) => {
    if (socket && isConnected) {
      socket.emit('timeslot:created', data);
    }
  };

  const emitTimeSlotUpdated = (data) => {
    if (socket && isConnected) {
      socket.emit('timeslot:updated', data);
    }
  };

  const emitTableCreated = (data) => {
    if (socket && isConnected) {
      socket.emit('table:created', data);
    }
  };

  const emitTableUpdated = (data) => {
    if (socket && isConnected) {
      socket.emit('table:updated', data);
    }
  };

  const value = {
    socket,
    isConnected,
    emitReservationCreated,
    emitReservationUpdated,
    emitReservationCancelled,
    emitTimeSlotCreated,
    emitTimeSlotUpdated,
    emitTableCreated,
    emitTableUpdated
  };

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
}; 