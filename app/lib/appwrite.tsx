import { Client, Account, Databases, Storage, ID, Avatars, AppwriteException,Query, OAuthProvider } from "appwrite";


 export const appwriteConfig = {
        endpoint: process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT as string,
        platform1:process.env.NEXT_PUBLIC_APPWRITE_PLATFORM1 as string,
        projectId:process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID as string,
        databaseId:process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID as string,
        userCollectionId:process.env.NEXT_PUBLIC_APPWRITE_USERID as string,  
        detailsCollectionId:process.env.NEXT_PUBLIC_APPWRITE_DETAILS as string,
        feedbackCollectionId:process.env.NEXT_PUBLIC_APPWRITE_FEEDBACK as string,
      };
      const client = new Client();
client
  .setEndpoint(appwriteConfig.endpoint)
  .setProject(appwriteConfig.projectId)
 export const accountt = new Account(client);
export const avatars = new Avatars(client);
 export const databases = new Databases(client);
 export const storage = new Storage(client);

 export async function createUser(
  email: string,
  password: string,
  name: string
) {
  try {
    // 1. Create Appwrite account
    const newAccount = await accountt.create(
      ID.unique(),
      email,
      password,
      name
    );

    if (!newAccount) {
      throw new Error("Account creation failed");
    }

    // 2. Automatically log the user in
    await accountt.createEmailPasswordSession({
      email,
      password,
    });

    // 3. Create user document in database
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
    // 1. Check if a session already exists
    try {
      await accountt.get(); // will succeed if logged in

      // If we reach here → session exists → delete it
      await accountt.deleteSession("current");
    } catch {
      // No active session → ignore
    }

    // 2. Create new session
    await accountt.createEmailPasswordSession({ email, password });

    // 3. Get user
    const user = await accountt.get();

    

    return user;

  } catch (error) {
    console.error(error);
    throw new Error("Invalid email or password");
  }
}



  export async function getAccount() {
    try {
      const currentAccount = await accountt.get();
  
      return currentAccount;
    } catch (error) {
    console.log(error)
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

// app/lib/appwrite.ts
export function signInWithGoogle() {
  accountt.createOAuth2Session({
    provider: OAuthProvider.Google,
    success: `${window.location.origin}/oauth`,
    failure: `${window.location.origin}/?error=google-cancelled`,
  });
}

export async function getOrCreateGoogleUser(currentAccount?: any) {
  const account = currentAccount ?? (await getAccount());

  if (!account) {
    throw new Error("No authenticated account found");
  }

  // 1. Check by accountid
  const existingById = await databases.listDocuments({
    databaseId: appwriteConfig.databaseId,
    collectionId: appwriteConfig.userCollectionId,
    queries: [Query.equal("accountid", account.$id), Query.limit(1)],
  });

  if (existingById.documents.length > 0) {
    return existingById.documents[0];
  }

  // 2. Create database document for new Google user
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