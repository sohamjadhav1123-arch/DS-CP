#pragma once

#include <array>
#include <cstdint>
#include <cstring>
#include <iomanip>
#include <sstream>
#include <string>
#include <vector>

namespace smarter {
namespace crypto {

class Sha256 {
public:
    static constexpr size_t DIGEST_SIZE = 32;
    static constexpr size_t BLOCK_SIZE = 64;

    Sha256() { reset(); }

    void reset() {
        state_ = {
            0x6a09e667u, 0xbb67ae85u, 0x3c6ef372u, 0xa54ff53au,
            0x510e527fu, 0x9b05688cu, 0x1f83d9abu, 0x5be0cd19u
        };
        bitLen_ = 0;
        bufferLen_ = 0;
    }

    void update(const uint8_t* data, size_t len) {
        for (size_t i = 0; i < len; ++i) {
            buffer_[bufferLen_++] = data[i];
            if (bufferLen_ == BLOCK_SIZE) {
                transform(buffer_.data());
                bitLen_ += 512;
                bufferLen_ = 0;
            }
        }
    }

    void update(const std::string& s) {
        update(reinterpret_cast<const uint8_t*>(s.data()), s.size());
    }

    std::array<uint8_t, DIGEST_SIZE> digest() {
        size_t i = bufferLen_;
        if (bufferLen_ < 56) {
            buffer_[i++] = 0x80;
            while (i < 56) buffer_[i++] = 0x00;
        } else {
            buffer_[i++] = 0x80;
            while (i < BLOCK_SIZE) buffer_[i++] = 0x00;
            transform(buffer_.data());
            std::memset(buffer_.data(), 0, 56);
        }

        bitLen_ += static_cast<uint64_t>(bufferLen_) * 8ULL;
        for (int j = 0; j < 8; ++j) {
            buffer_[63 - j] = static_cast<uint8_t>((bitLen_ >> (j * 8)) & 0xffu);
        }
        transform(buffer_.data());

        std::array<uint8_t, DIGEST_SIZE> out{};
        for (size_t j = 0; j < 8; ++j) {
            out[j * 4 + 0] = static_cast<uint8_t>((state_[j] >> 24) & 0xffu);
            out[j * 4 + 1] = static_cast<uint8_t>((state_[j] >> 16) & 0xffu);
            out[j * 4 + 2] = static_cast<uint8_t>((state_[j] >> 8) & 0xffu);
            out[j * 4 + 3] = static_cast<uint8_t>(state_[j] & 0xffu);
        }
        return out;
    }

private:
    static inline uint32_t rotr(uint32_t x, uint32_t n) {
        return (x >> n) | (x << (32 - n));
    }

    void transform(const uint8_t block[64]) {
        static constexpr uint32_t k[64] = {
            0x428a2f98u, 0x71374491u, 0xb5c0fbcfu, 0xe9b5dba5u, 0x3956c25bu, 0x59f111f1u, 0x923f82a4u, 0xab1c5ed5u,
            0xd807aa98u, 0x12835b01u, 0x243185beu, 0x550c7dc3u, 0x72be5d74u, 0x80deb1feu, 0x9bdc06a7u, 0xc19bf174u,
            0xe49b69c1u, 0xefbe4786u, 0x0fc19dc6u, 0x240ca1ccu, 0x2de92c6fu, 0x4a7484aau, 0x5cb0a9dcu, 0x76f988dau,
            0x983e5152u, 0xa831c66du, 0xb00327c8u, 0xbf597fc7u, 0xc6e00bf3u, 0xd5a79147u, 0x06ca6351u, 0x14292967u,
            0x27b70a85u, 0x2e1b2138u, 0x4d2c6dfcu, 0x53380d13u, 0x650a7354u, 0x766a0abbu, 0x81c2c92eu, 0x92722c85u,
            0xa2bfe8a1u, 0xa81a664bu, 0xc24b8b70u, 0xc76c51a3u, 0xd192e819u, 0xd6990624u, 0xf40e3585u, 0x106aa070u,
            0x19a4c116u, 0x1e376c08u, 0x2748774cu, 0x34b0bcb5u, 0x391c0cb3u, 0x4ed8aa4au, 0x5b9cca4fu, 0x682e6ff3u,
            0x748f82eeu, 0x78a5636fu, 0x84c87814u, 0x8cc70208u, 0x90befffau, 0xa4506cebu, 0xbef9a3f7u, 0xc67178f2u
        };

        uint32_t m[64]{};
        for (int i = 0; i < 16; ++i) {
            m[i] = (static_cast<uint32_t>(block[i * 4]) << 24) |
                   (static_cast<uint32_t>(block[i * 4 + 1]) << 16) |
                   (static_cast<uint32_t>(block[i * 4 + 2]) << 8) |
                   (static_cast<uint32_t>(block[i * 4 + 3]));
        }
        for (int i = 16; i < 64; ++i) {
            uint32_t s0 = rotr(m[i - 15], 7) ^ rotr(m[i - 15], 18) ^ (m[i - 15] >> 3);
            uint32_t s1 = rotr(m[i - 2], 17) ^ rotr(m[i - 2], 19) ^ (m[i - 2] >> 10);
            m[i] = m[i - 16] + s0 + m[i - 7] + s1;
        }

        uint32_t a = state_[0], b = state_[1], c = state_[2], d = state_[3];
        uint32_t e = state_[4], f = state_[5], g = state_[6], h = state_[7];

        for (int i = 0; i < 64; ++i) {
            uint32_t S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
            uint32_t ch = (e & f) ^ ((~e) & g);
            uint32_t temp1 = h + S1 + ch + k[i] + m[i];
            uint32_t S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
            uint32_t maj = (a & b) ^ (a & c) ^ (b & c);
            uint32_t temp2 = S0 + maj;

            h = g; g = f; f = e; e = d + temp1;
            d = c; c = b; b = a; a = temp1 + temp2;
        }

        state_[0] += a; state_[1] += b; state_[2] += c; state_[3] += d;
        state_[4] += e; state_[5] += f; state_[6] += g; state_[7] += h;
    }

    std::array<uint32_t, 8> state_{};
    uint64_t bitLen_ = 0;
    std::array<uint8_t, BLOCK_SIZE> buffer_{};
    size_t bufferLen_ = 0;
};

inline std::array<uint8_t, Sha256::DIGEST_SIZE> hmacSha256(
    const uint8_t* key, size_t keyLen,
    const uint8_t* data, size_t dataLen) {

    std::array<uint8_t, Sha256::BLOCK_SIZE> kPad{};
    if (keyLen > Sha256::BLOCK_SIZE) {
        Sha256 s;
        s.update(key, keyLen);
        auto hashed = s.digest();
        std::memcpy(kPad.data(), hashed.data(), hashed.size());
    } else if (keyLen > 0) {
        std::memcpy(kPad.data(), key, keyLen);
    }

    std::array<uint8_t, Sha256::BLOCK_SIZE> iPad{};
    std::array<uint8_t, Sha256::BLOCK_SIZE> oPad{};
    for (size_t i = 0; i < Sha256::BLOCK_SIZE; ++i) {
        iPad[i] = kPad[i] ^ 0x36u;
        oPad[i] = kPad[i] ^ 0x5cu;
    }

    Sha256 inner;
    inner.update(iPad.data(), iPad.size());
    if (dataLen > 0) inner.update(data, dataLen);
    auto innerDigest = inner.digest();

    Sha256 outer;
    outer.update(oPad.data(), oPad.size());
    outer.update(innerDigest.data(), innerDigest.size());
    return outer.digest();
}

inline std::vector<uint8_t> pbkdf2HmacSha256(
    const std::string& password,
    const uint8_t* salt, size_t saltLen,
    uint32_t iterations,
    size_t dkLen = 32) {

    std::vector<uint8_t> dk(dkLen, 0);
    uint32_t blockCount = static_cast<uint32_t>((dkLen + Sha256::DIGEST_SIZE - 1) / Sha256::DIGEST_SIZE);

    std::vector<uint8_t> saltBlock(saltLen + 4);
    if (saltLen > 0) {
        std::memcpy(saltBlock.data(), salt, saltLen);
    }

    for (uint32_t block = 1; block <= blockCount; ++block) {
        saltBlock[saltLen + 0] = static_cast<uint8_t>((block >> 24) & 0xffu);
        saltBlock[saltLen + 1] = static_cast<uint8_t>((block >> 16) & 0xffu);
        saltBlock[saltLen + 2] = static_cast<uint8_t>((block >> 8) & 0xffu);
        saltBlock[saltLen + 3] = static_cast<uint8_t>(block & 0xffu);

        auto u = hmacSha256(
            reinterpret_cast<const uint8_t*>(password.data()), password.size(),
            saltBlock.data(), saltBlock.size());
        auto t = u;

        for (uint32_t iter = 1; iter < iterations; ++iter) {
            u = hmacSha256(
                reinterpret_cast<const uint8_t*>(password.data()), password.size(),
                u.data(), u.size());
            for (size_t k = 0; k < Sha256::DIGEST_SIZE; ++k) {
                t[k] ^= u[k];
            }
        }

        size_t offset = static_cast<size_t>(block - 1) * Sha256::DIGEST_SIZE;
        size_t toCopy = (dkLen - offset < Sha256::DIGEST_SIZE) ? (dkLen - offset) : Sha256::DIGEST_SIZE;
        std::memcpy(dk.data() + offset, t.data(), toCopy);
    }
    return dk;
}

inline std::string toHex(const uint8_t* data, size_t len) {
    std::ostringstream oss;
    oss << std::hex << std::setfill('0');
    for (size_t i = 0; i < len; ++i) {
        oss << std::setw(2) << static_cast<unsigned int>(data[i]);
    }
    return oss.str();
}

inline std::string pbkdf2HmacSha256Hex(
    const std::string& password,
    const std::string& salt,
    uint32_t iterations = 10000,
    size_t dkLen = 32) {
    auto dk = pbkdf2HmacSha256(
        password,
        reinterpret_cast<const uint8_t*>(salt.data()), salt.size(),
        iterations, dkLen);
    return toHex(dk.data(), dk.size());
}

inline bool constantTimeEquals(const std::string& a, const std::string& b) {
    if (a.size() != b.size()) return false;
    uint8_t diff = 0;
    for (size_t i = 0; i < a.size(); ++i) {
        diff |= static_cast<uint8_t>(a[i]) ^ static_cast<uint8_t>(b[i]);
    }
    return diff == 0;
}

inline bool verifyPbkdf2TestVectors() {
    // Published PBKDF2-HMAC-SHA256 test vectors (password="password", salt="salt", dkLen=32)
    const std::string v1 = pbkdf2HmacSha256Hex("password", "salt", 1, 32);
    const std::string v2 = pbkdf2HmacSha256Hex("password", "salt", 2, 32);
    const std::string v4096 = pbkdf2HmacSha256Hex("password", "salt", 4096, 32);
    return v1 == "120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b" &&
           v2 == "ae4d0c95af6b46d32d0adff928f06dd02a303f8ef3c251dfd6e2d85a95474c43" &&
           v4096 == "c5e478d59288c841aa530db6845c4c8d962893a001ce4e11a4963873aa98134a";
}

} // namespace crypto
} // namespace smarter
