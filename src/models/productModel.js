class Product {
  constructor({ id, name, description, price, stock }) {
    this.id = id;
    this.name = name;
    this.description = description;
    this.price = price; // em reais
    this.stock = stock; // unidades disponíveis
  }

  hasStock(quantity) {
    return this.stock >= quantity;
  }

  toJSON() {
    return { id: this.id, name: this.name, description: this.description, price: this.price, stock: this.stock };
  }
}

module.exports = Product;
