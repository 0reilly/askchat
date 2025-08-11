import pdfParse from 'pdf-parse';

export interface DocumentProcessingResult {
    text: string;
    type: 'pdf' | 'text' | 'other';
    metadata?: {
        pages?: number;
        title?: string;
        author?: string;
    };
}

/**
 * Processes various document types and extracts text content
 * @param documentContent The document content (base64 for PDFs, text for others)
 * @param documentName The original filename
 * @returns Processed text content with metadata
 */
export async function processDocument(
    documentContent: string, 
    documentName: string
): Promise<DocumentProcessingResult> {
    console.log(`[Document Service] Processing document: ${documentName}`);
    
    // Determine document type from content or filename
    const isDataUri = documentContent.startsWith('data:');
    const isPdfDataUri = documentContent.startsWith('data:application/pdf;base64,');
    const isPdfByName = documentName?.toLowerCase().endsWith('.pdf');
    
    try {
        // Handle PDF documents
        if (isPdfDataUri || isPdfByName) {
            console.log('[Document Service] Processing as PDF...');
            
            let base64Content: string;
            if (isPdfDataUri) {
                base64Content = documentContent.substring('data:application/pdf;base64,'.length);
            } else {
                // Assume raw base64 if it's a PDF by name
                base64Content = documentContent;
            }
            
            const pdfBuffer = Buffer.from(base64Content, 'base64');
            const pdfData = await pdfParse(pdfBuffer);
            
            if (!pdfData.text || pdfData.text.trim().length === 0) {
                throw new Error('PDF contains no extractable text content');
            }
            
            console.log(`[Document Service] PDF processed successfully. Pages: ${pdfData.numpages}, Text length: ${pdfData.text.length}`);
            
            return {
                text: pdfData.text.trim(),
                type: 'pdf',
                metadata: {
                    pages: pdfData.numpages,
                    title: pdfData.info?.Title || undefined,
                    author: pdfData.info?.Author || undefined,
                }
            };
        }
        
        // Handle text documents (Word docs, plain text, etc.)
        else if (isDataUri) {
            // For other data URIs, we might need different processing
            console.log('[Document Service] Processing data URI document...');
            
            // For now, treat as text content
            // In the future, we could add support for Word docs, etc.
            return {
                text: 'Document format not fully supported. Please convert to PDF or plain text.',
                type: 'other'
            };
        }
        
        // Handle plain text content
        else {
            console.log('[Document Service] Processing as plain text...');
            
            if (!documentContent || documentContent.trim().length === 0) {
                throw new Error('Document contains no text content');
            }
            
            return {
                text: documentContent.trim(),
                type: 'text'
            };
        }
    } catch (error: any) {
        console.error('[Document Service] Error processing document:', error);
        throw new Error(`Failed to process document "${documentName}": ${error.message}`);
    }
}

/**
 * Formats document content for inclusion in chat context
 * @param result The processed document result
 * @param documentName The original filename
 * @returns Formatted string for chat context
 */
export function formatDocumentForChat(result: DocumentProcessingResult, documentName: string): string {
    const metadata = result.metadata;
    let metadataStr = '';
    
    if (metadata) {
        const metaParts = [];
        if (metadata.pages) metaParts.push(`${metadata.pages} pages`);
        if (metadata.title) metaParts.push(`Title: "${metadata.title}"`);
        if (metadata.author) metaParts.push(`Author: ${metadata.author}`);
        
        if (metaParts.length > 0) {
            metadataStr = ` (${metaParts.join(', ')})`;
        }
    }
    
    return `\n\n[Document "${documentName}"${metadataStr} - ${result.type.toUpperCase()}]:\n${result.text}\n[End of document]\n\n`;
}