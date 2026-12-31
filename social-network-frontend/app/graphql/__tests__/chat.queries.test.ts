// app/graphql/__tests__/chat.queries.test.ts
import {
    GET_CONVERSATIONS,
    GET_MESSAGES,
    START_PRIVATE_CHAT,
    SEND_MESSAGE,
    EDIT_MESSAGE,
    DELETE_MESSAGE,
    BLOCK_USER,
    UNBLOCK_USER,
    CREATE_GROUP,
    UPDATE_GROUP_INFO,
    ADD_MEMBER,
    PROMOTE_TO_ADMIN,
    DEMOTE_TO_MEMBER,
    REMOVE_MEMBER,
    LEAVE_GROUP,
    TOGGLE_CAN_ADD_MEMBERS,
    TRANSFER_OWNERSHIP,
    MARK_CONVERSATION_AS_READ,
    FORWARD_MESSAGE,
    DELETE_CONVERSATION,
} from '../chat.queries';

const getOperation = (doc: any) => doc.definitions.find((d: any) => d.kind === 'OperationDefinition');

const getVariableNames = (doc: any) => {
    const op = getOperation(doc);
    return (op?.variableDefinitions || []).map((v: any) => v.variable.name.value);
};

const getFieldNames = (selectionSet: any): string[] => {
    if (!selectionSet) return [];
    return selectionSet.selections
        .filter((s: any) => s.kind === 'Field')
        .map((s: any) => s.name.value);
};

describe('chat.queries', () => {
    // ==========================================================
    //  Queries
    // ==========================================================
    describe('GET_CONVERSATIONS', () => {
        it('1. باید operation از نوع query با نام GetConversations باشه', () => {
            const op = getOperation(GET_CONVERSATIONS);
            expect(op.operation).toBe('query');
            expect(op.name.value).toBe('GetConversations');
        });

        it('2. باید متغیرهای limit و offset رو داشته باشه', () => {
            expect(getVariableNames(GET_CONVERSATIONS)).toEqual(['limit', 'offset']);
        });

        it('3. باید فیلدهای اصلی getConversations رو انتخاب کنه', () => {
            const op = getOperation(GET_CONVERSATIONS);
            const rootFields = getFieldNames(op.selectionSet);
            expect(rootFields).toContain('getConversations');

            const convField = op.selectionSet.selections.find(
                (s: any) => s.name.value === 'getConversations'
            );
            const fields = getFieldNames(convField.selectionSet);
            expect(fields).toEqual(
                expect.arrayContaining([
                    'id', 'type', 'createdAt', 'updatedAt', 'unreadCount',
                    'blockedByMe', 'lastMessage', 'participants', 'groupInfo',
                ])
            );
        });
    });

    describe('GET_MESSAGES', () => {
        it('4. باید operation از نوع query با نام GetMessages باشه', () => {
            const op = getOperation(GET_MESSAGES);
            expect(op.operation).toBe('query');
            expect(op.name.value).toBe('GetMessages');
        });

        it('5. باید متغیرهای conversationId, limit, offset رو داشته باشه', () => {
            expect(getVariableNames(GET_MESSAGES)).toEqual(['conversationId', 'limit', 'offset']);
        });

        it('6. باید فیلدهای پیام شامل sender, forwardedFrom, replyTo رو انتخاب کنه', () => {
            const op = getOperation(GET_MESSAGES);
            const msgField = op.selectionSet.selections.find(
                (s: any) => s.name.value === 'getMessages'
            );
            const fields = getFieldNames(msgField.selectionSet);
            expect(fields).toEqual(
                expect.arrayContaining([
                    'id', 'content', 'mediaUrl', 'type', 'createdAt',
                    'isDeleted', 'isEdited', 'editedAt', 'sender', 'forwardedFrom', 'replyTo',
                ])
            );
        });
    });

    // ==========================================================
    //  Mutations
    // ==========================================================
    describe('START_PRIVATE_CHAT', () => {
        it('7. باید mutation با نام StartPrivateChat و متغیر userId باشه', () => {
            const op = getOperation(START_PRIVATE_CHAT);
            expect(op.operation).toBe('mutation');
            expect(op.name.value).toBe('StartPrivateChat');
            expect(getVariableNames(START_PRIVATE_CHAT)).toEqual(['userId']);
        });

        it('8. باید فیلدهای success, message, conversation رو برگردونه', () => {
            const op = getOperation(START_PRIVATE_CHAT);
            const field = op.selectionSet.selections.find(
                (s: any) => s.name.value === 'startPrivateChat'
            );
            expect(getFieldNames(field.selectionSet)).toEqual(
                expect.arrayContaining(['success', 'message', 'conversation'])
            );
        });
    });

    describe('SEND_MESSAGE', () => {
        it('9. باید mutation با نام SendMessage و متغیرهای درست باشه', () => {
            const op = getOperation(SEND_MESSAGE);
            expect(op.operation).toBe('mutation');
            expect(op.name.value).toBe('SendMessage');
            expect(getVariableNames(SEND_MESSAGE)).toEqual(
                expect.arrayContaining(['conversationId', 'content', 'mediaUrl', 'type', 'replyToId'])
            );
        });

        it('10. باید messageData با فیلدهای replyTo و forwardedFrom رو برگردونه', () => {
            const op = getOperation(SEND_MESSAGE);
            const field = op.selectionSet.selections.find(
                (s: any) => s.name.value === 'sendMessage'
            );
            const fields = getFieldNames(field.selectionSet);
            expect(fields).toEqual(expect.arrayContaining(['success', 'message', 'messageData']));

            const msgDataField = field.selectionSet.selections.find(
                (s: any) => s.name.value === 'messageData'
            );
            const dataFields = getFieldNames(msgDataField.selectionSet);
            expect(dataFields).toEqual(expect.arrayContaining(['id', 'content', 'replyTo', 'forwardedFrom']));
        });
    });

    describe('EDIT_MESSAGE', () => {
        it('11. باید mutation با نام EditMessage و متغیرهای messageId, content باشه', () => {
            const op = getOperation(EDIT_MESSAGE);
            expect(op.operation).toBe('mutation');
            expect(op.name.value).toBe('EditMessage');
            expect(getVariableNames(EDIT_MESSAGE)).toEqual(['messageId', 'content']);
        });
    });

    describe('DELETE_MESSAGE', () => {
        it('12. باید mutation با نام DeleteMessage و متغیر messageId باشه', () => {
            const op = getOperation(DELETE_MESSAGE);
            expect(op.operation).toBe('mutation');
            expect(op.name.value).toBe('DeleteMessage');
            expect(getVariableNames(DELETE_MESSAGE)).toEqual(['messageId']);
        });
    });

    describe('BLOCK_USER / UNBLOCK_USER', () => {
        it('13. BLOCK_USER باید mutation با متغیر userId باشه', () => {
            const op = getOperation(BLOCK_USER);
            expect(op.operation).toBe('mutation');
            expect(op.name.value).toBe('BlockUser');
            expect(getVariableNames(BLOCK_USER)).toEqual(['userId']);
        });

        it('14. UNBLOCK_USER باید mutation با متغیر userId باشه', () => {
            const op = getOperation(UNBLOCK_USER);
            expect(op.operation).toBe('mutation');
            expect(op.name.value).toBe('UnblockUser');
            expect(getVariableNames(UNBLOCK_USER)).toEqual(['userId']);
        });
    });

    describe('CREATE_GROUP', () => {
        it('15. باید mutation با نام CreateGroup و متغیرهای name, description, avatar, memberIds باشه', () => {
            const op = getOperation(CREATE_GROUP);
            expect(op.operation).toBe('mutation');
            expect(op.name.value).toBe('CreateGroup');
            expect(getVariableNames(CREATE_GROUP)).toEqual(
                expect.arrayContaining(['name', 'description', 'avatar', 'memberIds'])
            );
        });
    });

    describe('UPDATE_GROUP_INFO', () => {
        it('16. باید mutation با نام UpdateGroupInfo و متغیرهای conversationId, name, avatar, description باشه', () => {
            const op = getOperation(UPDATE_GROUP_INFO);
            expect(op.operation).toBe('mutation');
            expect(op.name.value).toBe('UpdateGroupInfo');
            expect(getVariableNames(UPDATE_GROUP_INFO)).toEqual(
                expect.arrayContaining(['conversationId', 'name', 'avatar', 'description'])
            );
        });
    });

    describe('ADD_MEMBER', () => {
        it('17. باید mutation با نام AddMember و متغیرهای conversationId, userId باشه', () => {
            const op = getOperation(ADD_MEMBER);
            expect(op.operation).toBe('mutation');
            expect(op.name.value).toBe('AddMember');
            expect(getVariableNames(ADD_MEMBER)).toEqual(['conversationId', 'userId']);
        });
    });

    describe('PROMOTE_TO_ADMIN / DEMOTE_TO_MEMBER / REMOVE_MEMBER', () => {
        it('18. PROMOTE_TO_ADMIN باید mutation با conversationId, userId باشه', () => {
            const op = getOperation(PROMOTE_TO_ADMIN);
            expect(op.operation).toBe('mutation');
            expect(op.name.value).toBe('PromoteToAdmin');
            expect(getVariableNames(PROMOTE_TO_ADMIN)).toEqual(['conversationId', 'userId']);
        });

        it('19. DEMOTE_TO_MEMBER باید mutation با conversationId, userId باشه', () => {
            const op = getOperation(DEMOTE_TO_MEMBER);
            expect(op.operation).toBe('mutation');
            expect(op.name.value).toBe('DemoteToMember');
            expect(getVariableNames(DEMOTE_TO_MEMBER)).toEqual(['conversationId', 'userId']);
        });

        it('20. REMOVE_MEMBER باید mutation با conversationId, userId باشه', () => {
            const op = getOperation(REMOVE_MEMBER);
            expect(op.operation).toBe('mutation');
            expect(op.name.value).toBe('RemoveMember');
            expect(getVariableNames(REMOVE_MEMBER)).toEqual(['conversationId', 'userId']);
        });
    });

    describe('LEAVE_GROUP', () => {
        it('21. باید mutation با نام LeaveGroup و متغیر conversationId باشه', () => {
            const op = getOperation(LEAVE_GROUP);
            expect(op.operation).toBe('mutation');
            expect(op.name.value).toBe('LeaveGroup');
            expect(getVariableNames(LEAVE_GROUP)).toEqual(['conversationId']);
        });
    });

    describe('TOGGLE_CAN_ADD_MEMBERS', () => {
        it('22. باید mutation با نام ToggleCanAddMembers و متغیرهای conversationId, userId, canAddMembers باشه', () => {
            const op = getOperation(TOGGLE_CAN_ADD_MEMBERS);
            expect(op.operation).toBe('mutation');
            expect(op.name.value).toBe('ToggleCanAddMembers');
            expect(getVariableNames(TOGGLE_CAN_ADD_MEMBERS)).toEqual(
                expect.arrayContaining(['conversationId', 'userId', 'canAddMembers'])
            );
        });
    });

    describe('TRANSFER_OWNERSHIP', () => {
        it('23. باید mutation با نام TransferOwnership و متغیرهای conversationId, newOwnerId باشه', () => {
            const op = getOperation(TRANSFER_OWNERSHIP);
            expect(op.operation).toBe('mutation');
            expect(op.name.value).toBe('TransferOwnership');
            expect(getVariableNames(TRANSFER_OWNERSHIP)).toEqual(['conversationId', 'newOwnerId']);
        });
    });

    describe('MARK_CONVERSATION_AS_READ', () => {
        it('24. باید mutation با نام MarkConversationAsRead و متغیر conversationId باشه', () => {
            const op = getOperation(MARK_CONVERSATION_AS_READ);
            expect(op.operation).toBe('mutation');
            expect(op.name.value).toBe('MarkConversationAsRead');
            expect(getVariableNames(MARK_CONVERSATION_AS_READ)).toEqual(['conversationId']);
        });
    });

    describe('FORWARD_MESSAGE', () => {
        it('25. باید mutation با نام ForwardMessage و متغیرهای messageId, targetConversationId باشه', () => {
            const op = getOperation(FORWARD_MESSAGE);
            expect(op.operation).toBe('mutation');
            expect(op.name.value).toBe('ForwardMessage');
            expect(getVariableNames(FORWARD_MESSAGE)).toEqual(['messageId', 'targetConversationId']);
        });

        it('26. باید messageData شامل forwardedFrom و sender رو برگردونه', () => {
            const op = getOperation(FORWARD_MESSAGE);
            const field = op.selectionSet.selections.find(
                (s: any) => s.name.value === 'forwardMessage'
            );
            const msgDataField = field.selectionSet.selections.find(
                (s: any) => s.name.value === 'messageData'
            );
            expect(getFieldNames(msgDataField.selectionSet)).toEqual(
                expect.arrayContaining(['id', 'content', 'forwardedFrom', 'sender'])
            );
        });
    });

    describe('DELETE_CONVERSATION', () => {
        it('27. باید mutation با نام DeleteConversation و متغیرهای conversationId, hardDelete باشه', () => {
            const op = getOperation(DELETE_CONVERSATION);
            expect(op.operation).toBe('mutation');
            expect(op.name.value).toBe('DeleteConversation');
            expect(getVariableNames(DELETE_CONVERSATION)).toEqual(['conversationId', 'hardDelete']);
        });
    });
});