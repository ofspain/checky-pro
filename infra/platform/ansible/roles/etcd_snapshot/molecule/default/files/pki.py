"""T15 rehearsal: a throwaway etcd CA and kubeadm-shaped certificates (server, peer, healthcheck-client) for
each member, written under <dir>/<i>/ with kubeadm's file names. Test only; nothing here is kept."""
import datetime
import ipaddress
import os
import sys

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import ExtendedKeyUsageOID, NameOID


def key():
    return ec.generate_private_key(ec.SECP256R1())


def name(cn):
    return x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, cn)])


def write(path, obj, private=False):
    data = (obj.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                              serialization.NoEncryption()) if private else obj.public_bytes(serialization.Encoding.PEM))
    with open(path, "wb") as f:
        f.write(data)
    os.chmod(path, 0o600 if private else 0o644)


def main(out, addresses):
    now = datetime.datetime.now(datetime.timezone.utc)
    ca_key = key()
    ca = (x509.CertificateBuilder().subject_name(name("etcd-ca")).issuer_name(name("etcd-ca"))
          .public_key(ca_key.public_key()).serial_number(x509.random_serial_number())
          .not_valid_before(now - datetime.timedelta(minutes=5)).not_valid_after(now + datetime.timedelta(days=1))
          .add_extension(x509.BasicConstraints(ca=True, path_length=None), critical=True)
          .add_extension(x509.KeyUsage(True, False, False, False, False, True, True, False, False), critical=True)
          .sign(ca_key, hashes.SHA256()))

    def leaf(cn, sans, usages):
        k = key()
        b = (x509.CertificateBuilder().subject_name(name(cn)).issuer_name(ca.subject).public_key(k.public_key())
             .serial_number(x509.random_serial_number()).not_valid_before(now - datetime.timedelta(minutes=5))
             .not_valid_after(now + datetime.timedelta(days=1))
             .add_extension(x509.ExtendedKeyUsage(usages), critical=False))
        if sans:
            b = b.add_extension(x509.SubjectAlternativeName(sans), critical=False)
        return k, b.sign(ca_key, hashes.SHA256())

    both = [ExtendedKeyUsageOID.SERVER_AUTH, ExtendedKeyUsageOID.CLIENT_AUTH]
    for i, address in enumerate(addresses):
        d = os.path.join(out, str(i))
        os.makedirs(d, exist_ok=True)
        write(os.path.join(d, "ca.crt"), ca)
        sans = [x509.DNSName("localhost"), x509.IPAddress(ipaddress.ip_address("127.0.0.1")),
                x509.IPAddress(ipaddress.ip_address(address))]
        for stem, cn, usages, alt in (("server", f"m{i}", both, sans), ("peer", f"m{i}", both, sans),
                                      ("healthcheck-client", "kube-etcd-healthcheck-client",
                                       [ExtendedKeyUsageOID.CLIENT_AUTH], None)):
            k, c = leaf(cn, alt, usages)
            write(os.path.join(d, f"{stem}.crt"), c)
            write(os.path.join(d, f"{stem}.key"), k, private=True)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])
