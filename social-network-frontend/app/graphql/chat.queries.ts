// app/graphql/chat.queries.ts
import { gql } from '@apollo/client';
import { TypedDocumentNode } from '@graphql-typed-document-node/core';

// =============================================
// ✅ Types & Interfaces
// =============================================

export type ConversationType = 'PRIVATE' | 'GROUP';
export type ParticipantRole = 'OWNER' | 'ADMIN' | 'MEMBER';
export type MessageType = 'TEXT' | 'IMAGE' | 'VIDEO' | 'VOICE' | 'AUDIO' | 'FILE';

export interface IChatUser {
  id: string;
  username: string;
  fullName: string;
  avatar: string | null;
}

export interface IMessage {
  id: string;
  content: string | null;
  mediaUrl: string | null;
  type: MessageType;
  createdAt: string;
  isDeleted: boolean;
  isEdited: boolean;
  editedAt: string | null;
  sender: IChatUser;
  replyTo?: IMessage | null;
  forwardedFrom?: IChatUser | null;
}

export interface IConversationParticipant {
  id: string;
  user: IChatUser;
  role: ParticipantRole;
  canAddMembers: boolean;
}

export interface IGroupInfo {
  id: string;
  name: string;
  avatar: string | null;
  description: string | null;
}

export interface IConversation {
  id: string;
  type: ConversationType;
  lastMessage: IMessage | null;
  participants: IConversationParticipant[];
  groupInfo: IGroupInfo | null;
  createdAt: string;
  updatedAt: string;
  unreadCount: number;
  blockedByMe: boolean;
}

// =============================================
// ✅ Queries
// =============================================

export interface GetConversationsResponse {
  getConversations: IConversation[];
}

export interface GetConversationsVariables {
  limit?: number;
  offset?: number;
}

export const GET_CONVERSATIONS: TypedDocumentNode<GetConversationsResponse, GetConversationsVariables> = gql`
  query GetConversations($limit: Int, $offset: Int) {
    getConversations(limit: $limit, offset: $offset) {
      id
      type
      createdAt
      updatedAt
      unreadCount
      blockedByMe
      lastMessage {
        id
        content
        type
        createdAt
        sender {
          id
          username
          fullName
          avatar
        }
      }
      participants {
        id
        role
        canAddMembers
        user {
          id
          username
          fullName
          avatar
        }
      }
      groupInfo {
        id
        name
        avatar
        description
      }
    }
  }
`;

export interface GetMessagesResponse {
  getMessages: IMessage[];
}

export interface GetMessagesVariables {
  conversationId: string;
  limit?: number;
  offset?: number;
}

export const GET_MESSAGES: TypedDocumentNode<GetMessagesResponse, GetMessagesVariables> = gql`
  query GetMessages($conversationId: ID!, $limit: Int, $offset: Int) {
    getMessages(conversationId: $conversationId, limit: $limit, offset: $offset) {
      id
      content
      mediaUrl
      type
      createdAt
      isDeleted
      isEdited
      editedAt
      sender {
        id
        username
        fullName
        avatar
      }
      forwardedFrom {
        id
        username
        fullName
        avatar
      }
      replyTo {
        id
        content
        type
        mediaUrl
        sender {
          id
          username
          fullName
          avatar
        }
      }
    }
  }
`;

// =============================================
// ✅ Mutations
// =============================================

export interface StartPrivateChatResponse {
  startPrivateChat: {
    success: boolean;
    message: string;
    conversation: IConversation | null;
  };
}

export interface StartPrivateChatVariables {
  userId: string;
}

export const START_PRIVATE_CHAT: TypedDocumentNode<StartPrivateChatResponse, StartPrivateChatVariables> = gql`
  mutation StartPrivateChat($userId: ID!) {
    startPrivateChat(userId: $userId) {
      success
      message
      conversation {
        id
        type
        createdAt
        updatedAt
        unreadCount
        lastMessage {
          id
          content
          type
          createdAt
          sender {
            id
            username
            fullName
            avatar
          }
        }
        participants {
          id
          role
          canAddMembers
          user {
            id
            username
            fullName
            avatar
          }
        }
        groupInfo {
          id
          name
          avatar
          description
        }
      }
    }
  }
`;

export interface SendMessageResponse {
  sendMessage: {
    success: boolean;
    message: string;
    messageData: IMessage | null;
  };
}

export interface SendMessageVariables {
  conversationId: string;
  content?: string;
  mediaUrl?: string;
  type: MessageType;
  replyToId?: string | null;
}

export const SEND_MESSAGE: TypedDocumentNode<SendMessageResponse, SendMessageVariables> = gql`
  mutation SendMessage(
    $conversationId: ID!
    $content: String
    $mediaUrl: String
    $type: MessageType!
    $replyToId: ID   # ✅ اضافه شد
  ) {
    sendMessage(
      conversationId: $conversationId
      content: $content
      mediaUrl: $mediaUrl
      type: $type
      replyToId: $replyToId   # ✅ اضافه شد
    ) {
      success
      message
      messageData {
        id
        content
        mediaUrl
        type
        createdAt
        isDeleted
        isEdited
        editedAt
        sender {
          id
          username
          fullName
          avatar
        }
        forwardedFrom {
          id
          username
          fullName
          avatar
        }
        replyTo {   # ✅ اضافه شد
          id
          content
          type
          mediaUrl
          sender {
            id
            username
            fullName
            avatar
          }
        }
      }
    }
  }
`;

export interface EditMessageResponse {
  editMessage: {
    success: boolean;
    message: string;
    messageData: IMessage | null;
  };
}

export interface EditMessageVariables {
  messageId: string;
  content: string;
}

export const EDIT_MESSAGE: TypedDocumentNode<EditMessageResponse, EditMessageVariables> = gql`
  mutation EditMessage($messageId: ID!, $content: String!) {
    editMessage(messageId: $messageId, content: $content) {
      success
      message
      messageData {
        id
        content
        isEdited
        editedAt
      }
    }
  }
`;

export interface DeleteMessageResponse {
  deleteMessage: {
    success: boolean;
    message: string;
    messageData: IMessage | null;
  };
}

export interface DeleteMessageVariables {
  messageId: string;
}

export const DELETE_MESSAGE: TypedDocumentNode<DeleteMessageResponse, DeleteMessageVariables> = gql`
  mutation DeleteMessage($messageId: ID!) {
    deleteMessage(messageId: $messageId) {
      success
      message
      messageData {
        id
        isDeleted
      }
    }
  }
`;

// =============================================
// ✅ Block (اختیاری برای مرحله بعد)
// =============================================

export interface BlockUserResponse {
  blockUser: {
    success: boolean;
    message: string;
  };
}

export interface BlockUserVariables {
  userId: string;
}

export const BLOCK_USER: TypedDocumentNode<BlockUserResponse, BlockUserVariables> = gql`
  mutation BlockUser($userId: ID!) {
    blockUser(userId: $userId) {
      success
      message
    }
  }
`;

export interface UnblockUserResponse {
  unblockUser: { success: boolean; message: string };
}
export interface UnblockUserVariables {
  userId: string;
}

export const UNBLOCK_USER: TypedDocumentNode<UnblockUserResponse, UnblockUserVariables> = gql`
  mutation UnblockUser($userId: ID!) {
    unblockUser(userId: $userId) {
      success
      message
    }
  }
`;

export interface CreateGroupResponse {
  createGroup: {
    success: boolean;
    message: string;
    conversation: IConversation | null;
  };
}

export interface CreateGroupVariables {
  name: string;
  description?: string;
  avatar?: string;
  memberIds: string[];
}

export const CREATE_GROUP: TypedDocumentNode<CreateGroupResponse, CreateGroupVariables> = gql`
  mutation CreateGroup($name: String!, $description: String, $avatar: String, $memberIds: [ID!]!) {
    createGroup(name: $name, description: $description, avatar: $avatar, memberIds: $memberIds) {
      success
      message
      conversation {
        id
        type
        createdAt
        updatedAt
        unreadCount
        lastMessage {
          id
          content
          type
          createdAt
          sender {
            id
            username
            fullName
            avatar
          }
        }
        participants {
          id
          role
          canAddMembers
          user {
            id
            username
            fullName
            avatar
          }
        }
        groupInfo {
          id
          name
          avatar
          description
        }
      }
    }
  }
`;

export interface UpdateGroupInfoResponse {
  updateGroupInfo: {
    success: boolean;
    message: string;
  };
}

export interface UpdateGroupInfoVariables {
  conversationId: string;
  name?: string;
  avatar?: string;
  description?: string;
}

export const UPDATE_GROUP_INFO: TypedDocumentNode<UpdateGroupInfoResponse, UpdateGroupInfoVariables> = gql`
  mutation UpdateGroupInfo($conversationId: ID!, $name: String, $avatar: String, $description: String) {
    updateGroupInfo(conversationId: $conversationId, name: $name, avatar: $avatar, description: $description) {
      success
      message
    }
  }
`;

export interface AddMemberResponse {
  addMember: {
    success: boolean;
    message: string;
  };
}

export interface AddMemberVariables {
  conversationId: string;
  userId: string;
}

export const ADD_MEMBER: TypedDocumentNode<AddMemberResponse, AddMemberVariables> = gql`
  mutation AddMember($conversationId: ID!, $userId: ID!) {
    addMember(conversationId: $conversationId, userId: $userId) {
      success
      message
    }
  }
`;

export interface PromoteToAdminResponse {
  promoteToAdmin: { success: boolean; message: string };
}
export interface PromoteToAdminVariables {
  conversationId: string;
  userId: string;
}

export const PROMOTE_TO_ADMIN: TypedDocumentNode<PromoteToAdminResponse, PromoteToAdminVariables> = gql`
  mutation PromoteToAdmin($conversationId: ID!, $userId: ID!) {
    promoteToAdmin(conversationId: $conversationId, userId: $userId) {
      success
      message
    }
  }
`;

export interface DemoteToMemberResponse {
  demoteToMember: { success: boolean; message: string };
}
export interface DemoteToMemberVariables {
  conversationId: string;
  userId: string;
}

export const DEMOTE_TO_MEMBER: TypedDocumentNode<DemoteToMemberResponse, DemoteToMemberVariables> = gql`
  mutation DemoteToMember($conversationId: ID!, $userId: ID!) {
    demoteToMember(conversationId: $conversationId, userId: $userId) {
      success
      message
    }
  }
`;

export interface RemoveMemberResponse {
  removeMember: { success: boolean; message: string };
}
export interface RemoveMemberVariables {
  conversationId: string;
  userId: string;
}

export const REMOVE_MEMBER: TypedDocumentNode<RemoveMemberResponse, RemoveMemberVariables> = gql`
  mutation RemoveMember($conversationId: ID!, $userId: ID!) {
    removeMember(conversationId: $conversationId, userId: $userId) {
      success
      message
    }
  }
`;

export interface LeaveGroupResponse {
  leaveGroup: { success: boolean; message: string };
}
export interface LeaveGroupVariables {
  conversationId: string;
}

export const LEAVE_GROUP: TypedDocumentNode<LeaveGroupResponse, LeaveGroupVariables> = gql`
  mutation LeaveGroup($conversationId: ID!) {
    leaveGroup(conversationId: $conversationId) {
      success
      message
    }
  }
`;

export interface ToggleCanAddMembersResponse {
  toggleCanAddMembers: { success: boolean; message: string };
}

export interface ToggleCanAddMembersVariables {
  conversationId: string;
  userId: string;
  canAddMembers: boolean;
}

export const TOGGLE_CAN_ADD_MEMBERS: TypedDocumentNode<
  ToggleCanAddMembersResponse,
  ToggleCanAddMembersVariables
> = gql`
  mutation ToggleCanAddMembers($conversationId: ID!, $userId: ID!, $canAddMembers: Boolean!) {
    toggleCanAddMembers(conversationId: $conversationId, userId: $userId, canAddMembers: $canAddMembers) {
      success
      message
    }
  }
`;

export interface TransferOwnershipResponse {
  transferOwnership: { success: boolean; message: string };
}

export interface TransferOwnershipVariables {
  conversationId: string;
  newOwnerId: string;
}

export const TRANSFER_OWNERSHIP: TypedDocumentNode<
  TransferOwnershipResponse,
  TransferOwnershipVariables
> = gql`
  mutation TransferOwnership($conversationId: ID!, $newOwnerId: ID!) {
    transferOwnership(conversationId: $conversationId, newOwnerId: $newOwnerId) {
      success
      message
    }
  }
`;

export interface MarkConversationAsReadResponse {
  markConversationAsRead: { success: boolean; message: string };
}

export interface MarkConversationAsReadVariables {
  conversationId: string;
}

export const MARK_CONVERSATION_AS_READ: TypedDocumentNode<
  MarkConversationAsReadResponse,
  MarkConversationAsReadVariables
> = gql`
  mutation MarkConversationAsRead($conversationId: ID!) {
    markConversationAsRead(conversationId: $conversationId) {
      success
      message
    }
  }
`;

export interface ForwardMessageResponse {
  forwardMessage: {
    success: boolean;
    message: string;
    messageData: IMessage | null;
  };
}

export interface ForwardMessageVariables {
  messageId: string;
  targetConversationId: string;
}

export const FORWARD_MESSAGE: TypedDocumentNode<ForwardMessageResponse, ForwardMessageVariables> = gql`
  mutation ForwardMessage($messageId: ID!, $targetConversationId: ID!) {
    forwardMessage(messageId: $messageId, targetConversationId: $targetConversationId) {
      success
      message
      messageData {
        id
        content
        mediaUrl
        type
        createdAt
        isDeleted
        isEdited
        editedAt
        forwardedFrom {
          id
          username
          fullName
          avatar
        }
        sender {
          id
          username
          fullName
          avatar
        }
      }
    }
  }
`;

export interface DeleteConversationResponse {
    deleteConversation: { success: boolean; message: string };
}

export interface DeleteConversationVariables {
    conversationId: string;
    hardDelete: boolean;
}

export const DELETE_CONVERSATION: TypedDocumentNode<
    DeleteConversationResponse,
    DeleteConversationVariables
> = gql`
  mutation DeleteConversation($conversationId: ID!, $hardDelete: Boolean!) {
    deleteConversation(conversationId: $conversationId, hardDelete: $hardDelete) {
      success
      message
    }
  }
`;