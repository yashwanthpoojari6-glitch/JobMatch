const mongoose = require('mongoose');

const weeklyWinnerSchema = new mongoose.Schema(
  {
    weekKey: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    college: {
      type: String,
      trim: true,
      default: '',
    },
    avatarUrl: {
      type: String,
      trim: true,
      default: '',
    },
    weeklyXP: {
      type: Number,
      default: 0,
    },
    weeklySolved: {
      type: Number,
      default: 0,
    },
    weeklyRepos: {
      type: Number,
      default: 0,
    },
    weeklyProjects: {
      type: Number,
      default: 0,
    },
    recordedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

const WeeklyWinner = mongoose.model('WeeklyWinner', weeklyWinnerSchema);
module.exports = WeeklyWinner;
