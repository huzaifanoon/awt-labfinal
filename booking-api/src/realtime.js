// Real-time push with Socket.IO.
// Rooms:
//   (everyone)     -> slot:taken, slot:freed, slots:changed   (availability is public)
//   "user:<id>"    -> that student's own appointment events only
//   "staff"        -> staff + admin see every appointment event
const { Server } = require('socket.io');
const { verifyToken } = require('./auth');

let io = null;

function initRealtime(httpServer) {
  io = new Server(httpServer);

  // Socket must send the same JWT in the handshake: io({ auth: { token } })
  io.use((socket, next) => {
    try {
      socket.data.user = verifyToken(socket.handshake.auth?.token);
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    socket.join(`user:${user.id}`);
    if (user.role === 'staff' || user.role === 'admin') socket.join('staff');
  });

  return io;
}

// ---- availability events: broadcast to ALL connected users ----
function slotTaken(slotId) {
  io?.emit('slot:taken', { slotId, available: false, at: new Date().toISOString() });
}

function slotFreed(slotId) {
  io?.emit('slot:freed', { slotId, available: true, at: new Date().toISOString() });
}

function slotsChanged(action, slot) {
  io?.emit('slots:changed', { action, slot }); // action = created | updated | deleted
}

// ---- appointment events: ONLY the owner student + staff room ----
function appointmentEvent(eventName, appointment) {
  io?.to(`user:${appointment.studentId}`).to('staff').emit(eventName, appointment);
}

module.exports = { initRealtime, slotTaken, slotFreed, slotsChanged, appointmentEvent };
