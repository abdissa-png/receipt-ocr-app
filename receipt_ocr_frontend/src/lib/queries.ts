// GraphQL Queries and Mutations

export const LOGIN_MUTATION = `
  mutation Login($input: LoginInput!) {
    login(input: $input) {
      user {
        id
        email
        createdAt
        updatedAt
        lastLoginAt
      }
      tokens {
        accessToken
        refreshToken
      }
    }
  }
`;

export const REGISTER_MUTATION = `
  mutation Register($input: RegisterInput!) {
    register(input: $input) {
      user {
        id
        email
        createdAt
        updatedAt
        lastLoginAt
      }
      tokens {
        accessToken
        refreshToken
      }
    }
  }
`;

export const UPLOAD_RECEIPT_MUTATION = `
  mutation UploadReceipt($file: Upload!) {
    uploadReceipt(file: $file) {
      jobId
      status
      message
    }
  }
`;

export const GET_RECEIPTS_QUERY = `
  query receipts(
    $filter: ReceiptFilterInput
    $sort: ReceiptSortInput
    $page: Int!
    $limit: Int!
  ) {
    receipts(filter: $filter, sort: $sort, page: $page, limit: $limit) {
      receipts {
        id
        userId
        jobId
        status
        storeName
        storeAddress
        date
        total
        subtotal
        tax
        currency
        rawText
        confidence
        imageUrl
        imagePath
        imageSize
        mimeType
        items {
          id
          name
          quantity
          unitPrice
          category
          createdAt
          updatedAt
        }
        processingStartedAt
        processingCompletedAt
        errorMessage
        retryCount
        createdAt
        updatedAt
      }
      totalCount
      pageSize
      currentPage
      totalPages
      hasNextPage
      hasPreviousPage
    }
  }
`;

export const GET_RECEIPT_QUERY = `
  query receipt($id: String!) {
    receipt(id: $id) {
      id
      userId
      jobId
      status
      storeName
      storeAddress
      date
      total
      subtotal
      tax
      currency
      rawText
      confidence
      imageUrl
      imagePath
      imageSize
      mimeType
      items {
        id
        name
        quantity
        unitPrice
        category
        createdAt
        updatedAt
      }
      processingStartedAt
      processingCompletedAt
      errorMessage
      retryCount
      createdAt
      updatedAt
    }
  }
`;

export const DELETE_RECEIPT_MUTATION = `
  mutation deleteReceipt($id: String!) {
    deleteReceipt(id: $id)
  }
`;

export const ME_QUERY = `
  query Me {
    me {
      id
      email
      createdAt
      updatedAt
      lastLoginAt
    }
  }
`;

export const MY_STATS_QUERY = `
  query MyStats {
    myStats {
      totalReceipts
      completedReceipts
      failedReceipts
      totalSpent
    }
  }
`;

// Subscriptions
export const RECEIPT_COMPLETED_SUBSCRIPTION = `
  subscription ReceiptCompleted {
    receiptCompleted {
      id
      userId
      jobId
      status
      storeName
      storeAddress
      date
      total
      subtotal
      tax
      currency
      rawText
      confidence
      imageUrl
      imagePath
      imageSize
      mimeType
      items {
        id
        name
        quantity
        unitPrice
        category
        createdAt
        updatedAt
      }
      processingStartedAt
      processingCompletedAt
      errorMessage
      retryCount
      createdAt
      updatedAt
    }
  }
`;

export const RECEIPT_STATUS_UPDATES_SUBSCRIPTION = `
  subscription ReceiptStatusUpdates($receiptId: String) {
    receiptStatusUpdates(receiptId: $receiptId) {
      receiptId
      status
      message
      timestamp
    }
  }
`;
