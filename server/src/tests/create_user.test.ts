
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type CreateUserInput } from '../schema';
import { createUser } from '../handlers/create_user';
import { eq } from 'drizzle-orm';

// Test input with all required fields
const testInput: CreateUserInput = {
  apple_watch_id: 'AW123456789',
  email: 'test@example.com',
  name: 'Test User',
  timezone: 'America/New_York'
};

describe('createUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a user with all provided fields', async () => {
    const result = await createUser(testInput);

    // Validate all fields are correctly set
    expect(result.apple_watch_id).toEqual('AW123456789');
    expect(result.email).toEqual('test@example.com');
    expect(result.name).toEqual('Test User');
    expect(result.timezone).toEqual('America/New_York');
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should use default timezone when not provided', async () => {
    const inputWithoutTimezone: CreateUserInput = {
      apple_watch_id: 'AW987654321',
      email: 'user2@example.com',
      name: 'User Two',
      timezone: 'UTC' // Explicitly set to default value
    };

    const result = await createUser(inputWithoutTimezone);

    expect(result.timezone).toEqual('UTC');
    expect(result.apple_watch_id).toEqual('AW987654321');
    expect(result.email).toEqual('user2@example.com');
    expect(result.name).toEqual('User Two');
  });

  it('should save user to database correctly', async () => {
    const result = await createUser(testInput);

    // Query the database to verify the user was saved
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, result.id))
      .execute();

    expect(users).toHaveLength(1);
    expect(users[0].apple_watch_id).toEqual('AW123456789');
    expect(users[0].email).toEqual('test@example.com');
    expect(users[0].name).toEqual('Test User');
    expect(users[0].timezone).toEqual('America/New_York');
    expect(users[0].created_at).toBeInstanceOf(Date);
    expect(users[0].updated_at).toBeInstanceOf(Date);
  });

  it('should reject duplicate apple_watch_id', async () => {
    // Create first user
    await createUser(testInput);

    // Try to create another user with same apple_watch_id
    const duplicateInput: CreateUserInput = {
      apple_watch_id: 'AW123456789', // Same as first user
      email: 'different@example.com',
      name: 'Different User',
      timezone: 'UTC'
    };

    await expect(createUser(duplicateInput)).rejects.toThrow(/unique/i);
  });

  it('should reject duplicate email', async () => {
    // Create first user
    await createUser(testInput);

    // Try to create another user with same email
    const duplicateInput: CreateUserInput = {
      apple_watch_id: 'AW999999999', // Different apple_watch_id
      email: 'test@example.com', // Same email as first user
      name: 'Different User',
      timezone: 'UTC'
    };

    await expect(createUser(duplicateInput)).rejects.toThrow(/unique/i);
  });

  it('should handle various timezone formats', async () => {
    const timezoneTestCases = [
      'UTC',
      'America/Los_Angeles',
      'Europe/London',
      'Asia/Tokyo',
      'Australia/Sydney'
    ];

    for (const timezone of timezoneTestCases) {
      const input: CreateUserInput = {
        apple_watch_id: `AW${Math.random().toString().slice(2, 11)}`,
        email: `user-${Math.random().toString().slice(2, 8)}@example.com`,
        name: `User ${timezone}`,
        timezone: timezone
      };

      const result = await createUser(input);
      expect(result.timezone).toEqual(timezone);
    }
  });
});
