const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// Import models
const User = require('../models/User');
const Table = require('../models/Table');
const TimeSlot = require('../models/TimeSlot');
const Reservation = require('../models/Reservation');
const Review = require('../models/Review');

// Sample data
const sampleUsers = [
  {
    name: 'John Customer',
    email: 'customer@example.com',
    password: 'password123',
    role: 'customer',
    phone: '+1-555-0101'
  },
  {
    name: 'Jane Staff',
    email: 'staff@example.com',
    password: 'password123',
    role: 'staff',
    phone: '+1-555-0102'
  },
  {
    name: 'Bob Manager',
    email: 'manager@example.com',
    password: 'password123',
    role: 'staff',
    phone: '+1-555-0103'
  },
  {
    name: 'Alice Customer',
    email: 'alice@example.com',
    password: 'password123',
    role: 'customer',
    phone: '+1-555-0104'
  }
];

const sampleTables = [
  {
    tableNumber: 'T1',
    capacity: 2,
    area: 'indoor',
    specialFeatures: ['window-view', 'quiet-area'],
    pricePerPerson: 25,
    description: 'Cozy window table for intimate dining'
  },
  {
    tableNumber: 'T2',
    capacity: 4,
    area: 'indoor',
    specialFeatures: ['family-friendly'],
    pricePerPerson: 20,
    description: 'Perfect for family meals'
  },
  {
    tableNumber: 'T3',
    capacity: 6,
    area: 'outdoor',
    specialFeatures: ['garden-view', 'romantic'],
    pricePerPerson: 30,
    description: 'Beautiful garden patio table'
  },
  {
    tableNumber: 'T4',
    capacity: 8,
    area: 'private',
    specialFeatures: ['quiet-area'],
    pricePerPerson: 35,
    description: 'Private dining room for special occasions'
  },
  {
    tableNumber: 'T5',
    capacity: 2,
    area: 'indoor',
    specialFeatures: ['bar-seating'],
    pricePerPerson: 18,
    description: 'Bar seating for casual dining'
  }
];

const sampleTimeSlots = [
  {
    startTime: '17:00',
    endTime: '19:00',
    maxPartySize: 4,
    specialPricing: 0,
    notes: 'Early dinner slot'
  },
  {
    startTime: '19:00',
    endTime: '21:00',
    maxPartySize: 6,
    specialPricing: 0,
    notes: 'Prime dinner time'
  },
  {
    startTime: '21:00',
    endTime: '23:00',
    maxPartySize: 4,
    specialPricing: 0,
    notes: 'Late dinner slot'
  },
  {
    startTime: '12:00',
    endTime: '14:00',
    maxPartySize: 8,
    specialPricing: 0,
    notes: 'Lunch slot'
  }
];

// Generate dates for the next 30 days
const generateDates = () => {
  const dates = [];
  const today = new Date();
  
  for (let i = 0; i < 30; i++) {
    const date = new Date(today);
    date.setDate(today.getDate() + i);
    dates.push(date);
  }
  
  return dates;
};

const seedData = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/restaurant-reservation');
    console.log('Connected to MongoDB');

    // Clear existing data
    await User.deleteMany({});
    await Table.deleteMany({});
    await TimeSlot.deleteMany({});
    await Reservation.deleteMany({});
    await Review.deleteMany({});
    console.log('Cleared existing data');

    // Create users
    const createdUsers = [];
    for (const userData of sampleUsers) {
      const user = await User.create(userData);
      createdUsers.push(user);
      console.log(`Created user: ${user.name} (${user.role})`);
    }

    // Create tables
    const createdTables = [];
    for (const tableData of sampleTables) {
      const table = await Table.create(tableData);
      createdTables.push(table);
      console.log(`Created table: ${table.tableNumber} (${table.capacity} seats, ${table.area})`);
    }

    // Create time slots for the next 30 days
    const dates = generateDates();
    const createdTimeSlots = [];
    
    for (const table of createdTables) {
      for (const date of dates) {
        for (const timeSlotData of sampleTimeSlots) {
          // Skip if table capacity is less than max party size
          if (table.capacity >= timeSlotData.maxPartySize) {
            const timeSlot = await TimeSlot.create({
              ...timeSlotData,
              tableId: table._id,
              date: date,
              createdBy: createdUsers.find(u => u.role === 'staff')._id
            });
            createdTimeSlots.push(timeSlot);
          }
        }
      }
    }
    console.log(`Created ${createdTimeSlots.length} time slots`);

    // Create some sample reservations
    const customer = createdUsers.find(u => u.role === 'customer');
    const staff = createdUsers.find(u => u.role === 'staff');
    
    // Sample reservation 1
    const reservation1 = await Reservation.create({
      userId: customer._id,
      tableId: createdTables[0]._id, // T1
      timeSlotId: createdTimeSlots[0]._id,
      partySize: 2,
      date: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), // 2 days from now
      startTime: '19:00',
      endTime: '21:00',
      status: 'confirmed',
      specialRequests: 'Window seat preferred',
      totalPrice: 50
    });

    // Sample reservation 2
    const reservation2 = await Reservation.create({
      userId: customer._id,
      tableId: createdTables[2]._id, // T3
      timeSlotId: createdTimeSlots[1]._id,
      partySize: 4,
      date: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
      startTime: '19:00',
      endTime: '21:00',
      status: 'pending',
      specialRequests: 'Birthday celebration',
      totalPrice: 120
    });

    // Sample reservation 3 (completed for review)
    const reservation3 = await Reservation.create({
      userId: customer._id,
      tableId: createdTables[1]._id, // T2
      timeSlotId: createdTimeSlots[2]._id,
      partySize: 3,
      date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
      startTime: '19:00',
      endTime: '21:00',
      status: 'completed',
      specialRequests: 'High chair needed',
      totalPrice: 60
    });

    console.log('Created sample reservations');

    // Create sample reviews
    const review1 = await Review.create({
      userId: customer._id,
      reservationId: reservation3._id,
      tableId: reservation3.tableId,
      rating: 5,
      comment: 'Excellent service and delicious food! The staff was very attentive and the atmosphere was perfect for our family dinner.',
      categories: {
        food: 5,
        service: 5,
        ambiance: 4,
        value: 4
      },
      isVerified: true
    });

    const review2 = await Review.create({
      userId: customer._id,
      reservationId: reservation1._id,
      tableId: reservation1.tableId,
      rating: 4,
      comment: 'Great experience overall. The window view was beautiful and the food was tasty. Would definitely recommend!',
      categories: {
        food: 4,
        service: 4,
        ambiance: 5,
        value: 4
      },
      isVerified: true
    });

    console.log('Created sample reviews');

    // Update time slots to mark some as unavailable
    await TimeSlot.findByIdAndUpdate(reservation1.timeSlotId, { isAvailable: false });
    await TimeSlot.findByIdAndUpdate(reservation2.timeSlotId, { isAvailable: false });
    await TimeSlot.findByIdAndUpdate(reservation3.timeSlotId, { isAvailable: false });

    console.log('Updated time slot availability');

    console.log('\n=== SEEDING COMPLETED SUCCESSFULLY ===');
    console.log(`Users created: ${createdUsers.length}`);
    console.log(`Tables created: ${createdTables.length}`);
    console.log(`Time slots created: ${createdTimeSlots.length}`);
    console.log(`Reservations created: 3`);
    console.log(`Reviews created: 2`);
    console.log('\nSample login credentials:');
    console.log('Customer: customer@example.com / password123');
    console.log('Staff: staff@example.com / password123');
    console.log('Manager: manager@example.com / password123');

  } catch (error) {
    console.error('Seeding error:', error);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
};

// Run seeding if this file is executed directly
if (require.main === module) {
  seedData();
}

module.exports = seedData; 