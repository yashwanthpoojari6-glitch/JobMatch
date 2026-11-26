const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    text: {
      type: String,
      required: [true, 'Comment text is required.'],
      trim: true,
      maxlength: [500, 'Comment cannot exceed 500 characters.'],
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const feedPostSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    authorRole: {
      type: String,
      enum: ['worker', 'employer', 'student', 'admin'],
      required: true,
      index: true,
    },
    content: {
      type: String,
      trim: true,
      maxlength: [1000, 'Post content cannot exceed 1000 characters.'],
      default: '',
    },
    categoryTag: {
      type: String,
      enum: ['general', 'work_showcase', 'hiring_update', 'project_demo', 'tips'],
      default: 'general',
    },
    mediaType: {
      type: String,
      enum: ['none', 'image', 'video'],
      default: 'none',
    },
    mediaUrl: {
      type: String,
      trim: true,
      default: '',
    },
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    comments: [commentSchema],
  },
  { timestamps: true }
);

feedPostSchema.index({ createdAt: -1 });
feedPostSchema.index({ authorRole: 1, createdAt: -1 });
feedPostSchema.index({ author: 1, createdAt: -1 });

const FeedPost = mongoose.model('FeedPost', feedPostSchema);
module.exports = FeedPost;
