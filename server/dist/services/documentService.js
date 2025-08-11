"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.processDocument = processDocument;
exports.formatDocumentForChat = formatDocumentForChat;
const pdf_parse_1 = __importDefault(require("pdf-parse"));
/**
 * Processes various document types and extracts text content
 * @param documentContent The document content (base64 for PDFs, text for others)
 * @param documentName The original filename
 * @returns Processed text content with metadata
 */
function processDocument(documentContent, documentName) {
    return __awaiter(this, void 0, void 0, function* () {
        var _a, _b;
        console.log(`[Document Service] Processing document: ${documentName}`);
        // Determine document type from content or filename
        const isDataUri = documentContent.startsWith('data:');
        const isPdfDataUri = documentContent.startsWith('data:application/pdf;base64,');
        const isPdfByName = documentName === null || documentName === void 0 ? void 0 : documentName.toLowerCase().endsWith('.pdf');
        try {
            // Handle PDF documents
            if (isPdfDataUri || isPdfByName) {
                console.log('[Document Service] Processing as PDF...');
                let base64Content;
                if (isPdfDataUri) {
                    base64Content = documentContent.substring('data:application/pdf;base64,'.length);
                }
                else {
                    // Assume raw base64 if it's a PDF by name
                    base64Content = documentContent;
                }
                const pdfBuffer = Buffer.from(base64Content, 'base64');
                const pdfData = yield (0, pdf_parse_1.default)(pdfBuffer);
                if (!pdfData.text || pdfData.text.trim().length === 0) {
                    throw new Error('PDF contains no extractable text content');
                }
                console.log(`[Document Service] PDF processed successfully. Pages: ${pdfData.numpages}, Text length: ${pdfData.text.length}`);
                return {
                    text: pdfData.text.trim(),
                    type: 'pdf',
                    metadata: {
                        pages: pdfData.numpages,
                        title: ((_a = pdfData.info) === null || _a === void 0 ? void 0 : _a.Title) || undefined,
                        author: ((_b = pdfData.info) === null || _b === void 0 ? void 0 : _b.Author) || undefined,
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
        }
        catch (error) {
            console.error('[Document Service] Error processing document:', error);
            throw new Error(`Failed to process document "${documentName}": ${error.message}`);
        }
    });
}
/**
 * Formats document content for inclusion in chat context
 * @param result The processed document result
 * @param documentName The original filename
 * @returns Formatted string for chat context
 */
function formatDocumentForChat(result, documentName) {
    const metadata = result.metadata;
    let metadataStr = '';
    if (metadata) {
        const metaParts = [];
        if (metadata.pages)
            metaParts.push(`${metadata.pages} pages`);
        if (metadata.title)
            metaParts.push(`Title: "${metadata.title}"`);
        if (metadata.author)
            metaParts.push(`Author: ${metadata.author}`);
        if (metaParts.length > 0) {
            metadataStr = ` (${metaParts.join(', ')})`;
        }
    }
    return `\n\n[Document "${documentName}"${metadataStr} - ${result.type.toUpperCase()}]:\n${result.text}\n[End of document]\n\n`;
}
