// src/graphql/schema/chat.schema.ts

export const chatTypeDefs = `
  enum ConversationType {
    PRIVATE
    GROUP
  }

  enum ParticipantRole {
    OWNER
    ADMIN
    MEMBER
  }

  enum MessageType {
    TEXT
    IMAGE
    VIDEO
    VOICE
    FILE
    AUDIO
  }

  type UserBasic {
    id: ID!
    username: String!
    fullName: String!
    avatar: String
  }

  type Message {
    id: ID!
    content: String
    mediaUrl: String
    type: MessageType!
    createdAt: String!
    isDeleted: Boolean!
    isEdited: Boolean!
    editedAt: String
    sender: UserBasic!
    replyTo: Message
    forwardedFrom: UserBasic
  }

  type ConversationParticipant {
    id: ID!
    user: UserBasic!
    role: ParticipantRole!
    canAddMembers: Boolean!
  }

  type GroupInfo {
    id: ID!
    name: String!
    avatar: String
    description: String
  }

  type Conversation {
    id: ID!
    type: ConversationType!
    lastMessage: Message
    participants: [ConversationParticipant!]!
    groupInfo: GroupInfo
    createdAt: String!
    updatedAt: String!
    unreadCount: Int! # ✅ تعداد پیام‌های خوانده‌نشده
    blockedByMe: Boolean! 
  }

  type MessageResponse {
    success: Boolean!
    message: String!
    messageData: Message
  }

  type ConversationResponse {
    success: Boolean!
    message: String!
    conversation: Conversation
  }

  type BlockResponse {
    success: Boolean!
    message: String!
  }

  extend type Query {
    getConversations(limit: Int, offset: Int): [Conversation!]!
    getMessages(conversationId: ID!, limit: Int, offset: Int): [Message!]!
  }

  extend type Mutation {
    # ✅ چت خصوصی
    startPrivateChat(userId: ID!): ConversationResponse!
    sendMessage(conversationId: ID!, content: String, mediaUrl: String, type: MessageType!, replyToId: ID): MessageResponse!
    editMessage(messageId: ID!, content: String!): MessageResponse!
    deleteMessage(messageId: ID!): MessageResponse!
    
    # ✅ مدیریت چت
    deleteConversation(conversationId: ID!, hardDelete: Boolean!): BlockResponse!
    blockUser(userId: ID!): BlockResponse!
    unblockUser(userId: ID!): BlockResponse!
    markConversationAsRead(conversationId: ID!): BlockResponse!
    forwardMessage(messageId: ID!, targetConversationId: ID!): MessageResponse!
    deleteConversation(conversationId: ID!, hardDelete: Boolean!): BlockResponse!
    # ✅ گروه‌ها
    createGroup(name: String!, description: String, avatar: String, memberIds: [ID!]!): ConversationResponse!
    updateGroupInfo(conversationId: ID!, name: String, avatar: String, description: String): ConversationResponse!
    addMember(conversationId: ID!, userId: ID!): BlockResponse!
    removeMember(conversationId: ID!, userId: ID!): BlockResponse!
    leaveGroup(conversationId: ID!): BlockResponse!
    promoteToAdmin(conversationId: ID!, userId: ID!): BlockResponse!
    demoteToMember(conversationId: ID!, userId: ID!): BlockResponse!
    transferOwnership(conversationId: ID!, newOwnerId: ID!): BlockResponse!
    toggleCanAddMembers(conversationId: ID!, userId: ID!, canAddMembers: Boolean!): BlockResponse!
  }
`;