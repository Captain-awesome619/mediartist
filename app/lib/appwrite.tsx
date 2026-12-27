import {
  Client,
  Account,
  Databases,
  Storage,
  ID,
  Avatars,
  AppwriteException,
  Query,
  OAuthProvider,
} from "appwrite";

export const appwriteConfig = {
  endpoint: process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT as string,
  platform1: process.env.NEXT_PUBLIC_APPWRITE_PLATFORM1 as string,
  projectId: process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID as string,
  databaseId: process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID as string,
  userCollectionId: process.env.NEXT_PUBLIC_APPWRITE_USERID as string,
  detailsCollectionId: process.env.NEXT_PUBLIC_APPWRITE_DETAILS as string,
  feedbackCollectionId: process.env.NEXT_PUBLIC_APPWRITE_FEEDBACK as string,
};

const client = new Client();
client
  .setEndpoint(appwriteConfig.endpoint)
  .setProject(appwriteConfig.projectId);

export const accountt = new Account(client);
export const avatars = new Avatars(client);
export const databases = new Databases(client);
export const storage = new Storage(client);

export interface WrapDetailsInput {
  userId: string; // $id of the document in userCollectionId
  anonymous: boolean;
  role: string;
  city: string;
  state: string;
  gender: string;
  initials: string;
}

export interface WrapFeedbackResponseItem {
  questionId: string;
  sectionId: string;
  sectionTitle: string;
  question: string;
  answer: string;
}

export interface WrapFeedbackInput {
  userId: string; // $id of the document in userCollectionId
  responses: WrapFeedbackResponseItem[];
}

export async function createUser(
  email: string,
  password: string,
  name: string
) {
  try {
    const newAccount = await accountt.create(
      ID.unique(),
      email,
      password,
      name
    );

    if (!newAccount) {
      throw new Error("Account creation failed");
    }

    await accountt.createEmailPasswordSession({
      email,
      password,
    });

    const newUser = await databases.createDocument(
      appwriteConfig.databaseId,
      appwriteConfig.userCollectionId,
      ID.unique(),
      {
        accountid: newAccount.$id,
        email,
        name,
      }
    );

    return newUser;
  } catch (error) {
    console.error("Signup error:", error);

    if ((error as AppwriteException)?.code === 409) {
      throw new Error("Email already exists. Please login instead.");
    }

    throw error;
  }
}

export async function signIn(email: string, password: string) {
  try {
    try {
      await accountt.get();
      await accountt.deleteSession("current");
    } catch {
      // No active session
    }

    await accountt.createEmailPasswordSession({ email, password });
    return await accountt.get();
  } catch (error) {
    console.error(error);
    throw new Error("Invalid email or password");
  }
}

export async function getAccount() {
  try {
    return await accountt.get();
  } catch (error) {
    console.log(error);
  }
}

export async function getCurrentUser() {
  try {
    const currentAccount = await getAccount();
    if (!currentAccount) return null;

    const currentUser = await databases.listDocuments({
      databaseId: appwriteConfig.databaseId,
      collectionId: appwriteConfig.userCollectionId,
      queries: [
        Query.equal("accountid", currentAccount.$id),
        Query.limit(1),
      ],
    });

    if (currentUser.documents.length === 0) {
      return null;
    }

    return currentUser.documents[0];
  } catch (error) {
    console.error("Get current user error:", error);
    return null;
  }
}

export function signInWithGoogle() {
  const origin = window.location.origin;
  return accountt.createOAuth2Session({
    provider: OAuthProvider.Google,
    success: `${origin}/oauth`,
    failure: `${origin}/?error=google-cancelled`,
  });
}

export async function getOrCreateGoogleUser(currentAccount?: any) {
  const account = currentAccount ?? (await getAccount());

  if (!account) {
    throw new Error("No authenticated account found");
  }

  const existingById = await databases.listDocuments({
    databaseId: appwriteConfig.databaseId,
    collectionId: appwriteConfig.userCollectionId,
    queries: [Query.equal("accountid", account.$id), Query.limit(1)],
  });

  if (existingById.documents.length > 0) {
    return existingById.documents[0];
  }

  return await databases.createDocument({
    databaseId: appwriteConfig.databaseId,
    collectionId: appwriteConfig.userCollectionId,
    documentId: ID.unique(),
    data: {
      accountid: account.$id,
      email: account.email,
      name: account.name || account.email.split("@")[0],
    },
  });
}

// 1-to-1 upsert into `details` collection
// 1-to-1 upsert into `details` collection
export async function upsertWrapDetails(input: WrapDetailsInput) {
  const data = {
    users: input.userId,
    anonymity: Boolean(input.anonymous),
    profession: input.role,
    city: input.city,
    state: input.state,
    gender: input.gender,
    intials: input.anonymous ? "" : input.initials,
  };

  const existing = await databases.listDocuments(
    appwriteConfig.databaseId,
    appwriteConfig.detailsCollectionId,
    [Query.equal("users", input.userId), Query.limit(1)]
  );

  if (existing.documents.length > 0) {
    return databases.updateDocument(
      appwriteConfig.databaseId,
      appwriteConfig.detailsCollectionId,
      existing.documents[0].$id,
      data
    );
  }

  return databases.createDocument(
    appwriteConfig.databaseId,
    appwriteConfig.detailsCollectionId,
    ID.unique(),
    data
  );
}

// 1-to-1 upsert into `feedback` collection (`responses` stored as stringified JSON)
export async function upsertWrapFeedback(input: WrapFeedbackInput) {
  const data = {
    users: input.userId,
    responses: JSON.stringify(input.responses),
  };

  const existing = await databases.listDocuments(
    appwriteConfig.databaseId,
    appwriteConfig.feedbackCollectionId,
    [Query.equal("users", input.userId), Query.limit(1)]
  );

  if (existing.documents.length > 0) {
    return databases.updateDocument(
      appwriteConfig.databaseId,
      appwriteConfig.feedbackCollectionId,
      existing.documents[0].$id,
      data
    );
  }

  return databases.createDocument(
    appwriteConfig.databaseId,
    appwriteConfig.feedbackCollectionId,
    ID.unique(),
    data
  );
}

export function parseWrapResponses(raw: unknown): WrapFeedbackResponseItem[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WrapFeedbackResponseItem[]) : [];
  } catch {
    return [];
  }
}

export interface WrapDetailsDoc {
  $id: string;
  annoynimty?: boolean;
  profession?: string;
  city?: string;
  state?: string;
  gender?: string;
  intials?: string;
  shareable?: boolean;
}

export interface WrapFeedbackDoc {
  $id: string;
  responses?: string;
}

export async function getWrapDetailsByUser(
  userId: string
): Promise<WrapDetailsDoc | null> {
  const res = await databases.listDocuments(
    appwriteConfig.databaseId,
    appwriteConfig.detailsCollectionId,
    [Query.equal("users", userId), Query.limit(1)]
  );
  return (res.documents[0] as unknown as WrapDetailsDoc) ?? null;
}

export async function getWrapFeedbackByUser(
  userId: string
): Promise<WrapFeedbackDoc | null> {
  const res = await databases.listDocuments(
    appwriteConfig.databaseId,
    appwriteConfig.feedbackCollectionId,
    [Query.equal("users", userId), Query.limit(1)]
  );
  return (res.documents[0] as unknown as WrapFeedbackDoc) ?? null;
}



export async function updateShareablePermission(
  detailsDocId: string,
  shareable = true
): Promise<WrapDetailsDoc> {
  if (!detailsDocId) {
    throw new Error("Missing details document ID.");
  }

  const updated = await databases.updateDocument(
    appwriteConfig.databaseId,
    appwriteConfig.detailsCollectionId,
    detailsDocId,
    { shareable: Boolean(shareable) }
  );

  return updated as unknown as WrapDetailsDoc;
}



export async function resetUserWrappedData(userId: string): Promise<void> {
  if (!userId) {
    throw new Error("Missing user ID.");
  }

  const [detailsRes, feedbackRes] = await Promise.all([
    databases.listDocuments(
      appwriteConfig.databaseId,
      appwriteConfig.detailsCollectionId,
      [Query.equal("users", userId), Query.limit(25)]
    ),
    databases.listDocuments(
      appwriteConfig.databaseId,
      appwriteConfig.feedbackCollectionId,
      [Query.equal("users", userId), Query.limit(25)]
    ),
  ]);

  const deletions = [
    ...detailsRes.documents.map((doc) =>
      databases.deleteDocument(
        appwriteConfig.databaseId,
        appwriteConfig.detailsCollectionId,
        doc.$id
      )
    ),
    ...feedbackRes.documents.map((doc) =>
      databases.deleteDocument(
        appwriteConfig.databaseId,
        appwriteConfig.feedbackCollectionId,
        doc.$id
      )
    ),
  ];

  await Promise.all(deletions);
}