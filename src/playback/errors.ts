/**
 * An error whose message is meant for the listener ("This score has no notes"). The player shows
 * the message of this kind of error and words anything else (a network failure, a bug) itself.
 */
export class UserFacingError extends Error {}
